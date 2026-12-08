import { type Attributes, type FindOptions, Op, sql } from "@sequelize/core"
import { isNil, isUndefined } from "lodash"

import { type Path } from "@/utils/deep-pick"
import {
  InformationSharingAgreementKnowledgeItem,
  User,
  type InformationSharingAgreement,
  type KnowledgeItem,
} from "@/models"
import { PolicyFactory } from "@/policies/base-policy"
import InformationSharingAgreementPolicy from "@/policies/information-sharing-agreement-policy"

export class InformationSharingAgreementKnowledgeItemPolicy extends PolicyFactory(
  InformationSharingAgreementKnowledgeItem
) {
  /**
   * Both halves must be readable: seeing the agreement alone would reveal which Knowledge
   * Items hang off it. Any ISA Group member of the Knowledge Item sees the link, so they
   * can reach its attachments; the item itself stays with the admins. See TK-24.
   */
  show(): boolean {
    if (!this.informationSharingAgreementPolicy.show()) return false

    return this.knowledgeItem.hasAccessGrantFor(this.user.id)
  }

  /**
   * Creating a Knowledge Item under an agreement, or linking one to it, is for the admin
   * of that agreement's internal ISA Group only. See TK-24.
   */
  create(): boolean {
    return this.isAdminOfInternalGroup()
  }

  update(): boolean {
    if (this.user.id === this.informationSharingAgreement.creatorId) return true
    if (this.user.isSystemAdmin) return true
    if (this.isAdminOfInternalGroup()) return true
    if (this.isAdminOfExternalGroup()) return true

    return false
  }

  destroy(): boolean {
    if (this.user.id === this.informationSharingAgreement.creatorId) return true
    if (this.user.isSystemAdmin) return true
    if (this.isAdminOfInternalGroup()) return true
    if (this.isAdminOfExternalGroup()) return true

    return false
  }

  permittedAttributes(): Path[] {
    return []
  }

  permittedAttributesForCreate(): Path[] {
    return ["informationSharingAgreementId", "knowledgeItemId", ...this.permittedAttributes()]
  }

  static policyScope(
    user: User
  ): FindOptions<Attributes<InformationSharingAgreementKnowledgeItem>> {
    // Intersects both scopes. Scoping on the agreement alone would list every Knowledge
    // Item attached to every agreement an internal user can see. Values are interpolated,
    // not replaced, so the scopes survive being spread into includes. See TK-24.
    const memberKnowledgeItemIds = sql`
      (
        SELECT
          archive_item_information_sharing_agreement_access_grants.archive_item_id
        FROM
          archive_item_information_sharing_agreement_access_grants
        WHERE
          archive_item_information_sharing_agreement_access_grants.user_id = ${user.id}
      )
    `
    return {
      where: {
        knowledgeItemId: {
          [Op.in]: memberKnowledgeItemIds,
        },
      },
      include: [
        {
          association: "informationSharingAgreement",
          attributes: ["id"],
          ...InformationSharingAgreementPolicy.policyScope(user),
          required: true,
        },
      ],
    }
  }

  private get knowledgeItem(): KnowledgeItem {
    const { knowledgeItem } = this.record
    if (isUndefined(knowledgeItem)) {
      throw new Error("Expected knowledge item association to be pre-loaded")
    }

    return knowledgeItem
  }

  private get informationSharingAgreementPolicy(): InformationSharingAgreementPolicy {
    const { informationSharingAgreement } = this.record
    if (isUndefined(informationSharingAgreement)) {
      throw new Error("Expected information sharing agreement association to be pre-loaded")
    }

    return new InformationSharingAgreementPolicy(this.user, informationSharingAgreement)
  }

  private isAdminOfInternalGroup(): boolean {
    const { internalGroupId } = this.informationSharingAgreement
    if (isNil(internalGroupId)) return false

    return this.user.isGroupAdminOf(internalGroupId)
  }

  private isAdminOfExternalGroup(): boolean {
    const { externalGroupId } = this.informationSharingAgreement
    if (isNil(externalGroupId)) return false

    return this.user.isGroupAdminOf(externalGroupId)
  }

  private get informationSharingAgreement(): InformationSharingAgreement {
    const { informationSharingAgreement } = this.record
    if (isUndefined(informationSharingAgreement)) {
      throw new Error("Expected information sharing agreement association to be pre-loaded")
    }

    return informationSharingAgreement
  }
}

export default InformationSharingAgreementKnowledgeItemPolicy
