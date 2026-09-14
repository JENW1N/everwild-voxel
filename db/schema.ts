import { sqliteTable, text, integer, primaryKey, index, uniqueIndex } from 'drizzle-orm/sqlite-core';

export const profiles = sqliteTable('profiles', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull(),
  name: text('name').notNull(),
  nameKey: text('name_key').notNull(),
  skin: text('skin').notNull().default('classic'),
  skinKey: text('skin_key'),
  createdAt: integer('created_at').notNull(),
  updatedAt: integer('updated_at').notNull(),
}, t => [uniqueIndex('profiles_user_unique').on(t.userId), uniqueIndex('profiles_name_unique').on(t.nameKey)]);

export const rooms = sqliteTable('rooms', {
  id: text('id').primaryKey(),
  revision: integer('revision').notNull().default(0),
  commitTag: text('commit_tag').notNull(),
  data: text('data').notNull(),
  updatedAt: integer('updated_at').notNull(),
});

export const playerSaves = sqliteTable('player_saves', {
  profileId: text('profile_id').notNull().references(() => profiles.id),
  roomId: text('room_id').notNull(),
  data: text('data').notNull(),
  updatedAt: integer('updated_at').notNull(),
}, t => [primaryKey({ columns: [t.profileId, t.roomId] })]);

export const worldBlocks = sqliteTable('world_blocks', {
  roomId: text('room_id').notNull(),
  dimension: text('dimension').notNull(),
  x: integer('x').notNull(), y: integer('y').notNull(), z: integer('z').notNull(),
  block: integer('block').notNull(),
  state: text('state'),
  revision: integer('revision').notNull(),
}, t => [
  primaryKey({ columns: [t.roomId, t.dimension, t.x, t.y, t.z] }),
  index('world_blocks_area').on(t.roomId, t.dimension, t.x, t.z),
  index('world_blocks_revision').on(t.roomId, t.dimension, t.revision),
]);

export const containers = sqliteTable('containers', {
  roomId: text('room_id').notNull(), dimension: text('dimension').notNull(),
  position: text('position').notNull(), data: text('data').notNull(),
  revision: integer('revision').notNull(),
}, t => [primaryKey({ columns: [t.roomId, t.dimension, t.position] })]);
