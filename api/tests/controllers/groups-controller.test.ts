import { UserGroup } from "@/models"
import {
  externalOrganizationFactory,
  groupFactory,
  userFactory,
  userGroupFactory,
} from "@/tests/factories"

import { mockCurrentUser, request } from "@/tests/support"

describe("api/src/controllers/groups-controller.ts", () => {
  describe("GroupsController", () => {
    describe("#show", () => {
      // External users used to get a 400 here: the current user's group memberships were
      // never loaded, so the policy threw. See TK-24.
      test("when an external user opens a group they belong to, returns the group", async () => {
        const externalOrganization = await externalOrganizationFactory.create()
        const externalUser = await userFactory.create({
          isExternal: true,
          externalOrganizationId: externalOrganization.id,
        })
        const group = await groupFactory.create({ isExternal: true })
        await userGroupFactory.create({ userId: externalUser.id, groupId: group.id })
        mockCurrentUser(externalUser)

        const response = await request().get(`/api/groups/${group.id}`)

        expect(response.status).toBe(200)
        expect(response.body.group).toMatchObject({ id: group.id })
      })

      test("when an external user opens another First Nation's group, returns 403", async () => {
        const externalOrganization = await externalOrganizationFactory.create()
        const externalUser = await userFactory.create({
          isExternal: true,
          externalOrganizationId: externalOrganization.id,
        })
        const outsider = await userFactory.create({
          isExternal: true,
          externalOrganizationId: (await externalOrganizationFactory.create()).id,
        })
        const otherFirstNationGroup = await groupFactory.create({ isExternal: true })
        await userGroupFactory.create({ userId: outsider.id, groupId: otherFirstNationGroup.id })
        mockCurrentUser(externalUser)

        const response = await request().get(`/api/groups/${otherFirstNationGroup.id}`)

        expect(response.status).toBe(403)
      })
    })

    describe("#create", () => {
      // A Group Admin who creates a group must be able to manage it.
      test("when a group admin creates a group, makes them its admin", async () => {
        const groupAdmin = await userFactory.create({ isExternal: false })
        const existingGroup = await groupFactory.create({ isExternal: false })
        await userGroupFactory.create({
          userId: groupAdmin.id,
          groupId: existingGroup.id,
          isAdmin: true,
        })
        mockCurrentUser(groupAdmin)

        const response = await request()
          .post("/api/groups")
          .send({ name: "Created By Group Admin", isExternal: false })

        expect(response.status).toBe(201)
        const userGroup = await UserGroup.findOne({
          where: { groupId: response.body.group.id, userId: groupAdmin.id },
        })
        expect(userGroup).toMatchObject({ isAdmin: true })
      })
    })
  })
})
