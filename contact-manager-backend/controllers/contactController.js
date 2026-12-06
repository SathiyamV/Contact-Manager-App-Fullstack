const asyncHandler = require("express-async-handler");
const Contact = require("../models/contactModel");
const { Types } = require("mongoose");

function fail(res, status, message) {
    res.status(status);
    throw new Error(message);
}

function ownedFilter(req, res) {
    if (!Types.ObjectId.isValid(req.params.id)) {
        fail(res, 400, "Invalid contact ID");
    }
    return { _id: req.params.id, user_id: req.user.id };
}

function contactFields(req, res, partial = false) {
    const result = {};
    for (const key of ["name", "email", "phone"]) {
        const value = req.body?.[key];
        if (value === undefined) continue;
        if (typeof value !== "string" || value.length > 320) {
            fail(res, 400, "Invalid contact field");
        }
        result[key] = value.trim();
        if (key !== "email" && !result[key]) fail(res, 400, "Name and phone are mandatory");
    }
    if (!partial && (!result.name || !result.phone)) {
        fail(res, 400, "Name and phone are mandatory");
    }
    if (partial && !Object.keys(result).length) fail(res, 400, "No editable fields supplied");
    return result;
}

const getContacts = asyncHandler(async (req, res) => {
    const contacts = await Contact.find({ user_id: req.user.id });
    res.status(200).json(contacts);
});

const getContactsById = asyncHandler(async (req, res) => {
    const contact = await Contact.findOne(ownedFilter(req, res));
    if (!contact) fail(res, 404, "Contact not found");
    res.json(contact);
});

const createContacts = asyncHandler(async (req, res) => {
    const fields = contactFields(req, res);
    const contact = await Contact.create({ ...fields, user_id: req.user.id });
    res.status(201).json(contact);
});

const updateContacts = asyncHandler(async (req, res) => {
    const filter = ownedFilter(req, res);
    const fields = contactFields(req, res, true);
    const contact = await Contact.findOneAndUpdate(
        filter, { $set: fields }, { new: true, runValidators: true }
    );
    if (!contact) fail(res, 404, "Contact not found");
    res.status(200).json(contact);
});

const deleteContacts = asyncHandler(async (req, res) => {
    const contact = await Contact.findOneAndDelete(ownedFilter(req, res));
    if (!contact) fail(res, 404, "Contact not found");
    res.status(200).json(contact);
});

const searchContacts = asyncHandler(async (req, res) => {
    const query = req.query.query;
    if (typeof query !== "string" || !query.trim() || query.length > 100) {
        fail(res, 400, "Supply a search query of 1–100 characters");
    }
    // Escape regex metacharacters; search for literal user-supplied text.
    const literal = query.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const contacts = await Contact.find({
        user_id: req.user.id,
        $or: ["name", "email", "phone"].map(field => ({
            [field]: { $regex: literal, $options: "i" }
        }))
    });
    res.json(contacts);
});

module.exports = {
    getContacts, getContactsById, createContacts,
    updateContacts, deleteContacts, searchContacts
};
