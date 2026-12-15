import { Pool } from "pg";
import { attachDatabasePool } from "@vercel/functions";

// One pool per function instance, shared by Better Auth and our queries.
export const pool = new Pool({ connectionString: process.env.DATABASE_URL });
attachDatabasePool(pool);
