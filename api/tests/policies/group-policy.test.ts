import { describe, test, expect } from "vitest"

import { Group, User } from "@/models"
import {
  externalOrganizationFactory,
  groupFactory,
  userFactory,
  userGroupFactory,
} from "@/tests/factories"

import GroupPolicy from "@/policies/group-policy"

describe("api/src/policies/group-policy.ts", () => {
  describe("GroupPolicy", () => {
    async function createExternalUser(externalOrganizationId: number) {
      return userFactory.create({ isExternal: true, externalOrganizationId })
    }

    async function joinGroup(user: User, group: Group, isAdmin = false) {
      await userGroupFactory.create({ userId: user.id, groupId: group.id, isAdmin })
    }

    async function asCurrentUser(user: User) {
      return User.withScope(["asCurrentUser"]).findByPk(user.id, { rejectOnEmpty: true })
    }

    describe("#show", () => {
      test("when actor is a system admin, returns true for any group", async () => {
        // Arrange
        const user = await userFactory.create({ roles: [User.Roles.SYSTEM_ADMIN] })
        const actor = await asCurrentUser(user)
        const group = await groupFactory.create({ isExternal: true })

        // Act, Assert
        expect(new GroupPolicy(actor, group).show()).toBe(true)
      })

      test("when actor is an internal group admin, returns true for an external group", async () => {
        // Arrange
        const user = await userFactory.create({ isExternal: false })
        await joinGroup(user, await groupFactory.create({ isExternal: false }), true)
        const actor = await asCurrentUser(user)
        const externalGroup = await groupFactory.create({ isExternal: true })

        // Act, Assert
        expect(new GroupPolicy(actor, externalGroup).show()).toBe(true)
      })

      test("when actor is internal and not a group admin, returns true for an internal group they are not in", async () => {
        // Arrange
        const user = await userFactory.create({ isExternal: false })
        const actor = await asCurrentUser(user)
        const internalGroup = await groupFactory.create({ isExternal: false })

        // Act, Assert
        expect(new GroupPolicy(actor, internalGroup).show()).toBe(true)
      })

      test("when actor is internal and not a group admin, returns false for an external group", async () => {
        // Arrange
        const user = await userFactory.create({ isExternal: false })
        const actor = await asCurrentUser(user)
        const externalGroup = await groupFactory.create({ isExternal: true })

        // Act, Assert
        expect(new GroupPolicy(actor, externalGroup).show()).toBe(false)
      })

      test("when actor is external and a member of the group, returns true", async () => {
        // Arrange
        const externalOrganization = await externalOrganizationFactory.create()
        const user = await createExternalUser(externalOrganization.id)
        const ownGroup = await groupFactory.create({ isExternal: true })
        await joinGroup(user, ownGroup)
        const actor = await asCurrentUser(user)

        // Act, Assert
        expect(new GroupPolicy(actor, ownGroup).show()).toBe(true)
      })

      // External Users can only see groups they are part of.
      test("when actor is external, not a group admin, and not a member, returns false even for their own First Nation's group", async () => {
        // Arrange
        const externalOrganization = await externalOrganizationFactory.create()
        const user = await createExternalUser(externalOrganization.id)
        const colleague = await createExternalUser(externalOrganization.id)
        const firstNationGroup = await groupFactory.create({ isExternal: true })
        await joinGroup(colleague, firstNationGroup)
        const actor = await asCurrentUser(user)

        // Act, Assert
        expect(new GroupPolicy(actor, firstNationGroup).show()).toBe(false)
      })

      // External Group Admins can view their own First Nation groups, not other FN groups.
      test("when actor is an external group admin, returns true for another of their First Nation's groups", async () => {
        // Arrange
        const externalOrganization = await externalOrganizationFactory.create()
        const user = await createExternalUser(externalOrganization.id)
        await joinGroup(user, await groupFactory.create({ isExternal: true }), true)
        const colleague = await createExternalUser(externalOrganization.id)
        const firstNationGroup = await groupFactory.create({ isExternal: true })
        await joinGroup(colleague, firstNationGroup)
        const actor = await asCurrentUser(user)

        // Act, Assert
        expect(new GroupPolicy(actor, firstNationGroup).show()).toBe(true)
      })

      test("when actor is an external group admin, returns false for another First Nation's group", async () => {
        // Arrange
        const externalOrganization = await externalOrganizationFactory.create()
        const user = await createExternalUser(externalOrganization.id)
        await joinGroup(user, await groupFactory.create({ isExternal: true }), true)
        const otherExternalOrganization = await externalOrganizationFactory.create()
        const outsider = await createExternalUser(otherExternalOrganization.id)
        const otherFirstNationGroup = await groupFactory.create({ isExternal: true })
        await joinGroup(outsider, otherFirstNationGroup)
        const actor = await asCurrentUser(user)

        // Act, Assert
        expect(new GroupPolicy(actor, otherFirstNationGroup).show()).toBe(false)
      })
    })

    describe(".policyScope", () => {
      test("when actor is internal and not a group admin, returns only internal groups", async () => {
        // Arrange
        const user = await userFactory.create({ isExternal: false })
        const actor = await asCurrentUser(user)
        const internalGroup = await groupFactory.create({ isExternal: false })
        const externalGroup = await groupFactory.create({ isExternal: true })

        // Act
        const scoped = GroupPolicy.applyScope([], actor)

        // Assert
        const ids = (await scoped.findAll()).map((group) => group.id)
        expect(ids).toContain(internalGroup.id)
        expect(ids).not.toContain(externalGroup.id)
      })

      test("when actor is an internal group admin, returns every group", async () => {
        // Arrange
        const user = await userFactory.create({ isExternal: false })
        const internalGroup = await groupFactory.create({ isExternal: false })
        await joinGroup(user, internalGroup, true)
        const actor = await asCurrentUser(user)
        const externalGroup = await groupFactory.create({ isExternal: true })

        // Act
        const scoped = GroupPolicy.applyScope([], actor)

        // Assert
        const ids = (await scoped.findAll()).map((group) => group.id)
        expect(ids).toContain(internalGroup.id)
        expect(ids).toContain(externalGroup.id)
      })

      test("when actor is an external group admin, returns their First Nation's groups only", async () => {
        // Arrange
        const externalOrganization = await externalOrganizationFactory.create()
        const user = await createExternalUser(externalOrganization.id)
        const ownGroup = await groupFactory.create({ isExternal: true })
        await joinGroup(user, ownGroup, true)
        const colleague = await createExternalUser(externalOrganization.id)
        const colleagueGroup = await groupFactory.create({ isExternal: true })
        await joinGroup(colleague, colleagueGroup)
        const otherExternalOrganization = await externalOrganizationFactory.create()
        const outsider = await createExternalUser(otherExternalOrganization.id)
        const otherFirstNationGroup = await groupFactory.create({ isExternal: true })
        await joinGroup(outsider, otherFirstNationGroup)
        const internalGroup = await groupFactory.create({ isExternal: false })
        const actor = await asCurrentUser(user)

        // Act
        const scoped = GroupPolicy.applyScope([], actor)

        // Assert
        const ids = (await scoped.findAll()).map((group) => group.id)
        expect(ids).toEqual(expect.arrayContaining([ownGroup.id, colleagueGroup.id]))
        expect(ids).not.toContain(otherFirstNationGroup.id)
        expect(ids).not.toContain(internalGroup.id)
      })

      // An external user must never enumerate another First Nation's group.
      test("when actor is external and not a group admin, returns only groups they are a member of", async () => {
        // Arrange
        const externalOrganization = await externalOrganizationFactory.create()
        const user = await createExternalUser(externalOrganization.id)
        const ownGroup = await groupFactory.create({ isExternal: true })
        await joinGroup(user, ownGroup)
        const colleague = await createExternalUser(externalOrganization.id)
        const colleagueGroup = await groupFactory.create({ isExternal: true })
        await joinGroup(colleague, colleagueGroup)
        const actor = await asCurrentUser(user)

        // Act
        const scoped = GroupPolicy.applyScope([], actor)

        // Assert
        const ids = (await scoped.findAll()).map((group) => group.id)
        expect(ids).toEqual([ownGroup.id])
      })
    })

    describe("#create", () => {
      test("when actor is a system admin, returns true", async () => {
        // Arrange
        const user = await userFactory.create({ roles: [User.Roles.SYSTEM_ADMIN] })
        const actor = await asCurrentUser(user)
        const group = Group.build({ isExternal: true, name: "Test Group", creatorId: actor.id })

        // Act, Assert
        expect(new GroupPolicy(actor, group).create()).toBe(true)
      })

      test("when actor is an internal group admin creating an internal group, returns true", async () => {
        // Arrange
        const user = await userFactory.create({ isExternal: false })
        await joinGroup(user, await groupFactory.create({ isExternal: false }), true)
        const actor = await asCurrentUser(user)
        const group = Group.build({ isExternal: false, name: "Test Group", creatorId: actor.id })

        // Act, Assert
        expect(new GroupPolicy(actor, group).create()).toBe(true)
      })

      test("when actor is an internal group admin creating an external group, returns false", async () => {
        // Arrange
        const user = await userFactory.create({ isExternal: false })
        await joinGroup(user, await groupFactory.create({ isExternal: false }), true)
        const actor = await asCurrentUser(user)
        const group = Group.build({ isExternal: true, name: "Test Group", creatorId: actor.id })

        // Act, Assert
        expect(new GroupPolicy(actor, group).create()).toBe(false)
      })

      test("when actor is an external group admin creating an external group, returns true", async () => {
        // Arrange
        const externalOrganization = await externalOrganizationFactory.create()
        const user = await createExternalUser(externalOrganization.id)
        await joinGroup(user, await groupFactory.create({ isExternal: true }), true)
        const actor = await asCurrentUser(user)
        const group = Group.build({ isExternal: true, name: "Test Group", creatorId: actor.id })

        // Act, Assert
        expect(new GroupPolicy(actor, group).create()).toBe(true)
      })

      test("when actor is not a group admin, returns false", async () => {
        // Arrange
        const user = await userFactory.create({ isExternal: false })
        const actor = await asCurrentUser(user)
        const group = Group.build({ isExternal: false, name: "Test Group", creatorId: actor.id })

        // Act, Assert
        expect(new GroupPolicy(actor, group).create()).toBe(false)
      })
    })

    describe("#update", () => {
      test("when actor is a system admin, returns true", async () => {
        // Arrange
        const user = await userFactory.create({ roles: [User.Roles.SYSTEM_ADMIN] })
        const actor = await asCurrentUser(user)
        const group = await groupFactory.create({ isExternal: false })

        // Act, Assert
        expect(new GroupPolicy(actor, group).update()).toBe(true)
      })

      test("when actor is admin of the group, returns true", async () => {
        // Arrange
        const user = await userFactory.create({ isExternal: false })
        const group = await groupFactory.create({ isExternal: false })
        await joinGroup(user, group, true)
        const actor = await asCurrentUser(user)

        // Act, Assert
        expect(new GroupPolicy(actor, group).update()).toBe(true)
      })

      // Group Admins can only edit their own groups.
      test("when actor is admin of a different group, returns false", async () => {
        // Arrange
        const user = await userFactory.create({ isExternal: false })
        const ownGroup = await groupFactory.create({ isExternal: false })
        const otherGroup = await groupFactory.create({ isExternal: false })
        await joinGroup(user, ownGroup, true)
        const actor = await asCurrentUser(user)

        // Act, Assert
        expect(new GroupPolicy(actor, otherGroup).update()).toBe(false)
      })
    })

    describe("#destroy", () => {
      test("when actor is a system admin, returns true", async () => {
        // Arrange
        const actor = await userFactory.create({ roles: [User.Roles.SYSTEM_ADMIN] })
        const group = await groupFactory.create({ isExternal: false })

        // Act, Assert
        expect(new GroupPolicy(actor, group).destroy()).toBe(true)
      })

      test("when actor is a group admin but not a system admin, returns false", async () => {
        // Arrange
        const user = await userFactory.create({ isExternal: false })
        const group = await groupFactory.create({ isExternal: false })
        await joinGroup(user, group, true)
        const actor = await asCurrentUser(user)

        // Act, Assert
        expect(new GroupPolicy(actor, group).destroy()).toBe(false)
      })
    })
  })
})
