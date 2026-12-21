import { Op } from "@sequelize/core"
import { isNil, isUndefined } from "lodash"

import db, {
  InformationSharingAgreement,
  InformationSharingAgreementAudit,
  InformationSharingAgreementKnowledgeItem,
  User,
} from "@/models"
import BaseService from "@/services/base-service"
import { KnowledgeItems } from "@/services"

/**
 * Expires a signed agreement: the Traditional Knowledge shared under it is removed from the
 * Vault, and the agreement itself stays on file as an inactive record. See TK-5.
 *
 * A Knowledge Item still shared under another agreement is only unlinked from this one, so
 * expiry never removes Traditional Knowledge another agreement still authorizes.
 */
export class ExpireService extends BaseService {
  constructor(
    private informationSharingAgreement: InformationSharingAgreement,
    private currentUser: User
  ) {
    super()
  }

  async perform(): Promise<InformationSharingAgreement> {
    if (!this.informationSharingAgreement.isSigned()) {
      throw new Error("Only signed agreements can expire.")
    }

    return db.transaction(async () => {
      await this.removeKnowledgeItems()

      await this.informationSharingAgreement.update({
        status: InformationSharingAgreement.Status.EXPIRED,
      })

      await InformationSharingAgreementAudit.create({
        informationSharingAgreementId: this.informationSharingAgreement.id,
        userId: this.currentUser.id,
        action: "Expired",
        description: "The agreement expired and its Traditional Knowledge was removed",
      })

      return this.informationSharingAgreement
    })
  }

  private async removeKnowledgeItems(): Promise<void> {
    const { id: informationSharingAgreementId } = this.informationSharingAgreement

    await InformationSharingAgreementKnowledgeItem.findEach(
      {
        where: { informationSharingAgreementId },
        include: ["knowledgeItem"],
      },
      async (informationSharingAgreementKnowledgeItem) => {
        const { knowledgeItemId, knowledgeItem } = informationSharingAgreementKnowledgeItem
        if (isUndefined(knowledgeItem)) {
          throw new Error("Expected knowledgeItem association to be preloaded.")
        }

        const otherAgreementLinkCount = await InformationSharingAgreementKnowledgeItem.count({
          where: {
            knowledgeItemId,
            informationSharingAgreementId: { [Op.ne]: informationSharingAgreementId },
          },
        })

        if (otherAgreementLinkCount > 0 || isNil(knowledgeItem)) {
          await informationSharingAgreementKnowledgeItem.destroy()
          return
        }

        // Expiry is the expected end of the agreement, not the early deletion TK-6 warns about.
        await KnowledgeItems.DestroyService.perform(knowledgeItem, this.currentUser, {
          skipDestroyedNotification: true,
        })
      }
    )
  }
}

export default ExpireService
