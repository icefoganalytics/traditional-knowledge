import { InformationSharingAgreement, User } from "@/models"
import ApplicationMailer, { MailPriority } from "@/mailers/application-mailer"

export type UpcomingExpiryMailerAttributes = {
  /** e.g. "60-Day Reminder: #ISA-42: Title - Upcoming Expiry - Review Required" */
  title: string
  /** e.g. "January 5, 2027" */
  expiresOn: string
  firstNationName: string
  departmentName: string
}

export class NotifyOfUpcomingExpiryMailer extends ApplicationMailer {
  constructor(
    private informationSharingAgreement: InformationSharingAgreement,
    private recipients: User[],
    private daysBeforeExpiry: number,
    private attributes: UpcomingExpiryMailerAttributes
  ) {
    super(__filename)
  }

  async perform() {
    const { id, title } = this.informationSharingAgreement
    const to = this.buildTo(this.recipients)

    const data = {
      identifier: `#ISA-${id}`,
      title,
      firstNationName: this.attributes.firstNationName,
      departmentName: this.attributes.departmentName,
      daysBeforeExpiry: this.daysBeforeExpiry,
      expiresOn: this.attributes.expiresOn,
    }

    return this.mail(
      {
        to,
        subject: this.attributes.title,
        priority: MailPriority.High,
      },
      data
    )
  }
}

export default NotifyOfUpcomingExpiryMailer
