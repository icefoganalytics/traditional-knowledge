import { type Attributes, type FindOptions, Op, sql } from "@sequelize/core"

import { type Path } from "@/utils/deep-pick"
import { KnowledgeItem, User } from "@/models"
import { PolicyFactory } from "@/policies/base-policy"

/**
 * The Knowledge Item record itself is for the ISA Group Admins of its agreement only:
 * they view it, add attachments and delete it. Other ISA Group members see only its
 * attachments (see KnowledgeItemFilePolicy). Neither its creator nor a System Admin gets
 * in without an access grant. Creation goes through
 * InformationSharingAgreementKnowledgeItemPolicy#create. See TK-24.
 */
export class KnowledgeItemsPolicy extends PolicyFactory(KnowledgeItem) {
  show(): boolean {
    return this.record.hasAdminAccessGrantFor(this.user.id)
  }

  update(): boolean {
    return this.record.hasAdminAccessGrantFor(this.user.id)
  }

  destroy(): boolean {
    return this.record.hasAdminAccessGrantFor(this.user.id)
  }

  permittedAttributes(): Path[] {
    const attributes: (keyof Attributes<KnowledgeItem>)[] = [
      "title",
      "description",
      "sharingPurpose",
      "confidentialityReceipt",
      "yukonFirstNations",
      "status",
      "securityLevel",
      "tags",
    ]

    return attributes
  }

  permittedAttributesForCreate(): Path[] {
    return [
      ...this.permittedAttributes(),
      {
        knowledgeItemCategoriesAttributes: ["categoryId"],
      },
      {
        knowledgeItemFilesAttributes: ["name", "path"],
      },
    ]
  }

  static policyScope(user: User): FindOptions<Attributes<KnowledgeItem>> {
    // The view already exposes user_id and access_level and filters out soft-deleted
    // grants and links, so no join back to information_sharing_agreement_access_grants is
    // needed. Values are interpolated, not replaced, so the scope stays self-contained.
    // 'admin' is InformationSharingAgreementAccessGrant.AccessLevels.ADMIN, written
    // inline because interpolated values are validated against the id column's type.
    const administeredKnowledgeItemIds = sql`
      (
        SELECT
          archive_item_information_sharing_agreement_access_grants.archive_item_id
        FROM
          archive_item_information_sharing_agreement_access_grants
        WHERE
          archive_item_information_sharing_agreement_access_grants.user_id = ${user.id}
          AND archive_item_information_sharing_agreement_access_grants.access_level = 'admin'
      )
    `
    return {
      where: {
        id: {
          [Op.in]: administeredKnowledgeItemIds,
        },
      },
    }
  }
}

export default KnowledgeItemsPolicy
