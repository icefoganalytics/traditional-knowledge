import { InformationSharingAgreement, User } from "@/models"
import ApplicationMailer from "@/mailers/application-mailer"

export class NotifyUserOfMembershipMailer extends ApplicationMailer {
  constructor(
    private informationSharingAgreement: InformationSharingAgreement,
    private user: User,
    private grantedBy: User
  ) {
    super(__filename)
  }

  async perform() {
    const to = this.buildTo([this.user])
    const subject = "NEW: Access granted in the TK Vault"

    const data = {
      firstName: this.user.firstName,
      grantedByName: this.grantedBy.displayName,
      title: this.informationSharingAgreement.title,
    }

    return this.mail({ to, subject }, data)
  }
}

export default NotifyUserOfMembershipMailer
