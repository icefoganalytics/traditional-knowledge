import { InformationSharingAgreement, InformationSharingAgreementAccessGrant } from "@/models"
import {
  groupFactory,
  informationSharingAgreementAccessGrantFactory,
  informationSharingAgreementFactory,
  informationSharingAgreementKnowledgeItemFactory,
  knowledgeItemFactory,
  userFactory,
} from "@/tests/factories"

import { mockCurrentUser, request } from "@/tests/support"

describe("api/src/controllers/knowledge-item-files-controller.ts", () => {
  describe("KnowledgeItemFilesController", () => {
    describe("#index", () => {
      // Regular ISA Group members see the attachments but not the Knowledge Item itself.
      // See TK-24.
      test("when a regular ISA Group member lists attachments, returns them while the item stays hidden", async () => {
        const member = await userFactory.create({ isExternal: false })
        const group = await groupFactory.create({ isExternal: false })
        const informationSharingAgreement = await informationSharingAgreementFactory.create({
          status: InformationSharingAgreement.Status.SIGNED,
          internalGroupId: group.id,
        })
        const knowledgeItem = await knowledgeItemFactory.create()
        await informationSharingAgreementKnowledgeItemFactory.create({
          informationSharingAgreementId: informationSharingAgreement.id,
          knowledgeItemId: knowledgeItem.id,
        })
        await informationSharingAgreementAccessGrantFactory.create({
          informationSharingAgreementId: informationSharingAgreement.id,
          groupId: group.id,
          userId: member.id,
          accessLevel: InformationSharingAgreementAccessGrant.AccessLevels.READ,
        })
        mockCurrentUser(member)

        const filesResponse = await request().get(`/api/knowledge-items/${knowledgeItem.id}/files`)
        const itemResponse = await request().get(`/api/knowledge-items/${knowledgeItem.id}`)

        expect(filesResponse.status).toBe(200)
        expect(filesResponse.body).toMatchObject({
          knowledgeItemFiles: [],
          policy: { show: true, create: false },
        })
        expect(itemResponse.status).toBe(403)
      })

      test("when the user is outside the ISA Group, returns 403", async () => {
        const outsider = await userFactory.create({ isExternal: false })
        const knowledgeItem = await knowledgeItemFactory.create()
        mockCurrentUser(outsider)

        const response = await request().get(`/api/knowledge-items/${knowledgeItem.id}/files`)

        expect(response.status).toBe(403)
      })
    })
  })
})
