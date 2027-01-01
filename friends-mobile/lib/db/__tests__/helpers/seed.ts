import { eq } from 'drizzle-orm';
import { db, getCurrentUserId, initializeDatabase } from '../../index';
import * as schema from '../../schema';
import { resetDb } from './expo-sqlite-shim';

/** Fresh in-memory database with the app's real schema; returns the local user's id. */
export async function freshDb(): Promise<string> {
  resetDb();
  await initializeDatabase();
  return getCurrentUserId();
}

let n = 0;
const uid = (prefix: string) => `${prefix}-${++n}`;

export async function addPerson(
  userId: string,
  name: string,
  extra: Partial<typeof schema.people.$inferInsert> = {}
): Promise<string> {
  const id = uid('p');
  await db.insert(schema.people).values({ id, userId, name, personType: 'primary', ...extra });
  return id;
}

export async function addOtherUser(): Promise<string> {
  const id = uid('u');
  await db.insert(schema.users).values({ id, email: `${id}@example.test`, displayName: id });
  return id;
}

export async function addConnection(
  userId: string,
  person1Id: string,
  person2Id: string,
  extra: Partial<typeof schema.connections.$inferInsert> = {}
): Promise<string> {
  const id = uid('c');
  await db
    .insert(schema.connections)
    .values({ id, userId, person1Id, person2Id, relationshipType: 'friend', ...extra });
  return id;
}

export async function addRelation(
  userId: string,
  subjectId: string,
  relationType: (typeof schema.relations.$inferInsert)['relationType'],
  objectLabel: string,
  extra: Partial<typeof schema.relations.$inferInsert> = {}
): Promise<string> {
  const id = uid('r');
  await db.insert(schema.relations).values({ id, userId, subjectId, relationType, objectLabel, ...extra });
  return id;
}

export async function getPerson(id: string) {
  const [row] = await db.select().from(schema.people).where(eq(schema.people.id, id));
  return row;
}
