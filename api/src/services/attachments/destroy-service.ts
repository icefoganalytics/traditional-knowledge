import db, { Attachment, User } from "@/models"
import BaseService from "@/services/base-service"

export class DestroyService extends BaseService {
  constructor(
    private attachment: Attachment,
    private currentUser: User
  ) {
    super()
  }

  async perform(): Promise<void> {
    await db.transaction(async () => {
      await this.attachment.destroy()
    })
  }
}

export default DestroyService
