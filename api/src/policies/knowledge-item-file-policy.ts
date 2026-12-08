import { isUndefined } from "lodash"

import { type KnowledgeItem, KnowledgeItemFile } from "@/models"
import { PolicyFactory } from "@/policies/base-policy"

/**
 * Attachments are visible to every ISA Group member of the Knowledge Item's agreement,
 * while only its ISA Group Admins add them. The Knowledge Item record itself stays with
 * the admins; see KnowledgeItemsPolicy. See TK-24.
 */
export class KnowledgeItemFilePolicy extends PolicyFactory(KnowledgeItemFile) {
  show(): boolean {
    return this.knowledgeItem.hasAccessGrantFor(this.user.id)
  }

  create(): boolean {
    return this.knowledgeItem.hasAdminAccessGrantFor(this.user.id)
  }

  private get knowledgeItem(): KnowledgeItem {
    const { knowledgeItem } = this.record
    if (isUndefined(knowledgeItem)) {
      throw new Error("Expected knowledge item association to be pre-loaded")
    }

    return knowledgeItem
  }
}

export default KnowledgeItemFilePolicy
