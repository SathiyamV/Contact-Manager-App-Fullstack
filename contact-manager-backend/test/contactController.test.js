const { test, mock } = require("node:test");
const assert = require("node:assert/strict");
const Contact = require("../models/contactModel");
const controller = require("../controllers/contactController");
const id = "507f1f77bcf86cd799439011";
const owner = "507f1f77bcf86cd799439012";

async function invoke(handler, extra = {}) {
    const req = { params: { id }, user: { id: owner }, body: {}, query: {}, ...extra };
    const result = { status: 200, body: undefined, error: undefined };
    const res = {
        status(code) { result.status = code; return this; },
        json(body) { result.body = body; return this; }
    };
    await handler(req, res, err => { result.error = err; });
    return result;
}

test("read by ID scopes database lookup to authenticated owner", async t => {
    const find = t.mock.method(Contact, "findOne", async () => null);
    const result = await invoke(controller.getContactsById);
    assert.deepEqual(find.mock.calls[0].arguments[0], { _id: id, user_id: owner });
    assert.equal(result.status, 404);
    assert.ok(result.error);
});

test("invalid contact ID rejected before database access", async t => {
    const find = t.mock.method(Contact, "findOne", async () => null);
    const result = await invoke(controller.getContactsById, { params: { id: "bad" } });
    assert.equal(result.status, 400);
    assert.equal(find.mock.calls.length, 0);
});

test("update cannot reassign ownership or inject arbitrary fields", async t => {
    const update = t.mock.method(Contact, "findOneAndUpdate", async () => ({ name: "New" }));
    const result = await invoke(controller.updateContacts, {
        body: { name: "New", user_id: "other", $unset: { user_id: 1 } }
    });
    assert.equal(result.status, 200);
    assert.deepEqual(update.mock.calls[0].arguments, [
        { _id: id, user_id: owner }, { $set: { name: "New" } },
        { new: true, runValidators: true }
    ]);
});

test("delete scopes the atomic operation to authenticated owner", async t => {
    const remove = t.mock.method(Contact, "findOneAndDelete", async () => null);
    const result = await invoke(controller.deleteContacts);
    assert.deepEqual(remove.mock.calls[0].arguments[0], { _id: id, user_id: owner });
    assert.equal(result.status, 404);
});

test("search escapes metacharacters and scopes results to owner", async t => {
    const find = t.mock.method(Contact, "find", async () => []);
    const result = await invoke(controller.searchContacts, { query: { query: ".*" } });
    assert.equal(result.status, 200);
    const filter = find.mock.calls[0].arguments[0];
    assert.equal(filter.user_id, owner);
    assert.equal(filter.$or[0].name.$regex, "\\.\\*");
});

test("create rejects missing required fields", async t => {
    const create = t.mock.method(Contact, "create", async () => ({}));
    const result = await invoke(controller.createContacts, { body: { name: "Test" } });
    assert.equal(result.status, 400);
    assert.equal(create.mock.calls.length, 0);
});

test("create assigns ownership from authentication, not request body", async t => {
    const create = t.mock.method(Contact, "create", async data => data);
    const result = await invoke(controller.createContacts, {
        body: { name: "Test", phone: "123", user_id: "other" }
    });
    assert.equal(result.status, 201);
    assert.equal(create.mock.calls[0].arguments[0].user_id, owner);
});
