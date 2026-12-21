import type { Knex } from "knex"

export async function up(knex: Knex): Promise<void> {
  await knex.schema.alterTable("users", (table) => {
    table.boolean("email_notifications_enabled").defaultTo(true).alter()
  })

  // Nobody could have opted in before now: the setting defaulted to off, so emails were
  // never sent. An explicit opt-out cannot be told apart from that default. See TK-6.
  await knex("users").update({ email_notifications_enabled: true })
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.alterTable("users", (table) => {
    table.boolean("email_notifications_enabled").defaultTo(false).alter()
  })
}
