import logger from "@/utils/logger"
import db, {
  KnowledgeItem,
  KnowledgeItemAudit,
  KnowledgeItemCategory,
  KnowledgeItemFile,
  InformationSharingAgreementKnowledgeItem,
  User,
} from "@/models"
import BaseService from "@/services/base-service"
import { KnowledgeItemFiles, Notifications } from "@/services"

export class DestroyService extends BaseService {
  constructor(
    private knowledgeItem: KnowledgeItem,
    private currentUser: User,
    private options: {
      skipDestroyedNotification?: boolean
    } = {}
  ) {
    super()
  }

  async perform(): Promise<void> {
    const { id: knowledgeItemId, title } = this.knowledgeItem
    const { displayName } = this.currentUser

    if (this.options.skipDestroyedNotification) {
      return this.destroy(knowledgeItemId, title, displayName)
    }

    // Loaded before deletion: removing the agreement links also removes the access grants
    // that say who must be told. See TK-6.
    const knowledgeItemWithAccessGrants =
      await this.loadKnowledgeItemWithAccessGrants(knowledgeItemId)

    await this.destroy(knowledgeItemId, title, displayName)

    await this.safeAttemptNotify(knowledgeItemWithAccessGrants)
  }

  private async destroy(knowledgeItemId: number, title: string, displayName: string) {
    await db.transaction(async () => {
      await this.removeChildEntities(knowledgeItemId)

      await this.knowledgeItem.destroy()

      await this.trackKnowledgeItemDestroyEvent(knowledgeItemId, title, displayName)
    })
  }

  private async loadKnowledgeItemWithAccessGrants(knowledgeItemId: number): Promise<KnowledgeItem> {
    return KnowledgeItem.findByPk(knowledgeItemId, {
      include: [
        {
          association: "accessGrants",
          through: { attributes: [] },
          include: ["user", "informationSharingAgreement"],
        },
      ],
      rejectOnEmpty: true,
    })
  }

  /** A failed notification must not undo a completed deletion. */
  private async safeAttemptNotify(knowledgeItem: KnowledgeItem): Promise<void> {
    try {
      await Notifications.KnowledgeItems.DestroyedService.perform(knowledgeItem, this.currentUser)
    } catch (error) {
      logger.error(`Failed to notify of destroyed knowledge item ${knowledgeItem.id}: ${error}`, {
        error,
      })
    }
  }

  /** The audit trail is kept: deletion removes the files, not the record of what happened. See TK-5. */
  private async removeChildEntities(knowledgeItemId: number): Promise<void> {
    await this.removeInformationSharingAgreementLinks(knowledgeItemId)
    await this.removeCategories(knowledgeItemId)
    await this.removeFiles(knowledgeItemId)
  }

  private async removeInformationSharingAgreementLinks(knowledgeItemId: number): Promise<void> {
    await InformationSharingAgreementKnowledgeItem.destroy({
      where: {
        knowledgeItemId,
      },
    })
  }

  private async removeCategories(knowledgeItemId: number): Promise<void> {
    await KnowledgeItemCategory.destroy({
      where: {
        knowledgeItemId,
      },
    })
  }

  private async removeFiles(knowledgeItemId: number): Promise<void> {
    await KnowledgeItemFile.findEach(
      {
        where: {
          knowledgeItemId,
        },
      },
      async (knowledgeItemFile) => {
        await KnowledgeItemFiles.DestroyService.perform(knowledgeItemFile, this.currentUser)
      }
    )
  }

  private async trackKnowledgeItemDestroyEvent(
    knowledgeItemId: number,
    title: string,
    displayName: string
  ): Promise<void> {
    await KnowledgeItemAudit.create({
      knowledgeItemId,
      action: "Deleted",
      userId: this.currentUser.id,
      description: `${displayName} deleted knowledge item "${title}"`,
    })
  }
}

export default DestroyService
