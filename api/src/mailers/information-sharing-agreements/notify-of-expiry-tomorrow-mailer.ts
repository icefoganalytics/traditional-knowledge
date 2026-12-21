import { InformationSharingAgreement, User } from "@/models"
import ApplicationMailer from "@/mailers/application-mailer"
import { type UpcomingExpiryMailerAttributes } from "@/mailers/information-sharing-agreements/notify-of-upcoming-expiry-mailer"

export class NotifyOfExpiryTomorrowMailer extends ApplicationMailer {
  constructor(
    private informationSharingAgreement: InformationSharingAgreement,
    private recipients: User[],
    private attributes: UpcomingExpiryMailerAttributes
  ) {
    super(__filename)
  }

  async perform() {
    const to = this.buildTo(this.recipients)

    const data = {
      title: this.informationSharingAgreement.title,
      firstNationName: this.attributes.firstNationName,
      departmentName: this.attributes.departmentName,
      expiresOn: this.attributes.expiresOn,
    }

    return this.mail({ to, subject: this.attributes.title }, data)
  }
}

export default NotifyOfExpiryTomorrowMailer
