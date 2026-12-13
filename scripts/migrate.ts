import { openDb } from "../src/db/client";

openDb(process.env.DATABASE_PATH ?? "./data/finance.db");
console.log("Migrations applied.");
