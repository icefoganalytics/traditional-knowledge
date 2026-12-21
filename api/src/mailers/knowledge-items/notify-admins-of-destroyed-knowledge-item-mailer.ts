import { InformationSharingAgreement, User } from "@/models"
import ApplicationMailer from "@/mailers/application-mailer"

export class NotifyAdminsOfDestroyedKnowledgeItemMailer extends ApplicationMailer {
  constructor(
    private informationSharingAgreement: InformationSharingAgreement,
    private recipient: User
  ) {
    super(__filename)
  }

  async perform() {
    const to = this.buildTo([this.recipient])
    const subject = "ACTION NEEDED: Unexpected Deletion of TK from the Vault"

    const data = {
      firstName: this.recipient.firstName,
      title: this.informationSharingAgreement.title,
    }

    return this.mail({ to, subject }, data)
  }
}

export default NotifyAdminsOfDestroyedKnowledgeItemMailer
