import { APPLICATION_NAME } from "@/config"

import { InformationSharingAgreement, User } from "@/models"
import ApplicationMailer from "@/mailers/application-mailer"
import { type DestroyedAttachmentDetails } from "@/services/notifications/attachments"

export class NotifyOfDestroyedAttachmentMailer extends ApplicationMailer {
  constructor(
    private attachment: DestroyedAttachmentDetails,
    private informationSharingAgreement: InformationSharingAgreement,
    private recipients: User[],
    private currentUser: User
  ) {
    super(__filename)
  }

  async perform() {
    const { id, title } = this.informationSharingAgreement
    const to = this.buildTo(this.recipients)
    const identifier = `#ISA-${id}`
    const subject = `${APPLICATION_NAME}: An attachment was removed from agreement ${identifier}`

    const data = {
      identifier,
      title,
      attachmentName: this.attachment.name,
      removedBy: this.currentUser.displayName,
      informationSharingAgreementId: id,
    }

    return this.mail({ to, subject }, data)
  }
}

export default NotifyOfDestroyedAttachmentMailer
