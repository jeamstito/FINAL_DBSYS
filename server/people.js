import express from "express";
import { pool } from "./db.js";

const router = express.Router();

function httpError(statusCode, message) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

function jsonArray(value, label) {
  if (Array.isArray(value)) return value;
  if (typeof value === "string") {
    const parsed = JSON.parse(value);
    if (Array.isArray(parsed)) return parsed;
  }
  throw httpError(400, `${label} must be an array.`);
}

function placeholders(values) {
  return values.map(() => "?").join(", ");
}

router.get("/", async (_request, response, next) => {
  try {
    const [people] = await pool.query(`
      SELECT id, person_id AS personId, household_id AS householdId, name,
        purok, barangay, birth, civil_status AS civilStatus, contact,
        philsys_no AS philSysNo, household_type AS household,
        family_count AS family, family_members AS familyMembers, status,
        consent, registration_source AS registrationSource,
        portrait_data AS portrait
      FROM people
      ORDER BY created_at, id
    `);
    const [households] = await pool.query(`
      SELECT id, members, member_names AS memberNames, barangay
      FROM households
      ORDER BY created_at, id
    `);
    response.json({ people, households });
  } catch (error) {
    next(error);
  }
});

router.post("/sync", async (request, response, next) => {
  const people = request.body?.people || {};
  const households = request.body?.households || {};
  let peopleUpserts;
  let householdUpserts;
  let peopleDeletes;
  let householdDeletes;

  try {
    peopleUpserts = jsonArray(people.upsert, "people.upsert");
    householdUpserts = jsonArray(households.upsert, "households.upsert");
    peopleDeletes = jsonArray(people.delete, "people.delete");
    householdDeletes = jsonArray(households.delete, "households.delete");
    peopleUpserts.forEach((person) => {
      if (!person.id || !person.name || !person.householdId) {
        throw httpError(400, "Each person needs an ID, name, and household ID.");
      }
      if (!Array.isArray(person.familyMembers)) {
        throw httpError(400, "Each person's familyMembers must be an array.");
      }
    });
    householdUpserts.forEach((household) => {
      if (!household.id || !Array.isArray(household.memberNames)) {
        throw httpError(400, "Each household needs an ID and memberNames array.");
      }
    });
    peopleDeletes.forEach((id) => {
      if (typeof id !== "string" || !id) throw httpError(400, "Invalid person ID to delete.");
    });
    householdDeletes.forEach((id) => {
      if (typeof id !== "string" || !id) throw httpError(400, "Invalid household ID to delete.");
    });
  } catch (error) {
    next(error);
    return;
  }

  let connection;
  let transactionStarted = false;
  try {
    connection = await pool.getConnection();
    await connection.beginTransaction();
    transactionStarted = true;

    for (const household of householdUpserts) {
      await connection.execute(
        `INSERT INTO households (id, members, member_names, barangay)
         VALUES (?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE members = VALUES(members),
           member_names = VALUES(member_names), barangay = VALUES(barangay)`,
        [
          household.id,
          household.members || household.memberNames.length || 1,
          JSON.stringify(household.memberNames),
          household.barangay || "",
        ],
      );
    }

    for (const person of peopleUpserts) {
      await connection.execute(
        `INSERT INTO people (
           id, person_id, household_id, name, purok, barangay, birth,
           civil_status, contact, philsys_no, household_type, family_count,
           family_members, status, consent, registration_source, portrait_data
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE person_id = VALUES(person_id),
           household_id = VALUES(household_id), name = VALUES(name),
           purok = VALUES(purok), barangay = VALUES(barangay),
           birth = VALUES(birth), civil_status = VALUES(civil_status),
           contact = VALUES(contact), philsys_no = VALUES(philsys_no),
           household_type = VALUES(household_type), family_count = VALUES(family_count),
           family_members = VALUES(family_members), status = VALUES(status),
           consent = VALUES(consent), registration_source = VALUES(registration_source),
           portrait_data = VALUES(portrait_data)`,
        [
          person.id,
          person.personId || null,
          person.householdId,
          person.name,
          person.purok || "",
          person.barangay || "",
          person.birth || "",
          person.civilStatus || "",
          person.contact || "",
          person.philSysNo || "",
          person.household || "",
          person.family || 1,
          JSON.stringify(person.familyMembers),
          person.status || "Enrolled",
          Boolean(person.consent),
          person.registrationSource || "manual",
          person.portrait || null,
        ],
      );
    }

    if (peopleDeletes.length) {
      const slots = placeholders(peopleDeletes);
      const [claims] = await connection.query(
        `SELECT id FROM claims WHERE person_id IN (${slots}) LIMIT 1`,
        peopleDeletes,
      );
      if (claims.length) throw httpError(409, "A beneficiary with claim history cannot be deleted.");
      await connection.query(`DELETE FROM people WHERE id IN (${slots})`, peopleDeletes);
    }

    if (householdDeletes.length) {
      const slots = placeholders(householdDeletes);
      const [claims] = await connection.query(
        `SELECT id FROM claims WHERE household_id IN (${slots}) LIMIT 1`,
        householdDeletes,
      );
      if (claims.length) throw httpError(409, "A household with claim history cannot be deleted.");
      const [members] = await connection.query(
        `SELECT id FROM people WHERE household_id IN (${slots}) LIMIT 1`,
        householdDeletes,
      );
      if (members.length) throw httpError(409, "A household with beneficiaries cannot be deleted.");
      await connection.query(`DELETE FROM households WHERE id IN (${slots})`, householdDeletes);
    }

    await connection.commit();
    response.json({ status: "ok" });
  } catch (error) {
    if (connection && transactionStarted) {
      try {
        await connection.rollback();
      } catch (rollbackError) {
        console.error("MySQL transaction rollback failed:", rollbackError.message);
      }
    }
    if (error.code === "ER_DUP_ENTRY") {
      error.statusCode = 409;
      error.message = "That Resident ID is already registered.";
    }
    next(error);
  } finally {
    if (connection) connection.release();
  }
});

export default router;
