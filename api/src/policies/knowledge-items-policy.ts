import { type Attributes, type FindOptions, Op, sql } from "@sequelize/core"

import { type Path } from "@/utils/deep-pick"
import { KnowledgeItem, User } from "@/models"
import { PolicyFactory } from "@/policies/base-policy"

// TODO: consider replacing direct "user" access with access control record
export class KnowledgeItemsPolicy extends PolicyFactory(KnowledgeItem) {
  /**
   * Knowledge is protected by ISA Group membership alone: any member may view it and its
   * attachments, only the ISA Group Admins may add attachments or delete it. Neither its
   * creator nor a System Admin gets in without an access grant. Creation goes through
   * InformationSharingAgreementKnowledgeItemPolicy#create. See TK-24.
   */
  show(): boolean {
    return this.record.hasAccessGrantFor(this.user.id)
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
    // The view already exposes user_id and filters out soft-deleted grants and links,
    // so no join back to information_sharing_agreement_access_grants is needed.
    //
    // The user id is interpolated rather than passed via `replacements` so this scope
    // stays self-contained: replacements are not honoured when a scope is spread into
    // an `include`, as InformationSharingAgreementKnowledgeItemPolicy does. See TK-24.
    const accessibleKnowledgeItemIds = sql`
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
        id: {
          [Op.in]: accessibleKnowledgeItemIds,
        },
      },
    }
  }
}

export default KnowledgeItemsPolicy
