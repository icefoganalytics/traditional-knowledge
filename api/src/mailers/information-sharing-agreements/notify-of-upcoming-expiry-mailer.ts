import { isNil, isUndefined } from "lodash"

import { InformationSharingAgreement, User } from "@/models"
import ApplicationMailer, { MailPriority } from "@/mailers/application-mailer"

export type UpcomingExpiryMailerAttributes = {
  /** e.g. "60-Day Reminder: #ISA-42: Title - Upcoming Expiry - Review Required" */
  title: string
  /** e.g. "January 5, 2027" */
  expiresOn: string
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
    const { id, title, externalGroupContact, internalGroupContact } =
      this.informationSharingAgreement
    if (isUndefined(externalGroupContact) || isUndefined(internalGroupContact)) {
      throw new Error("Expected externalGroupContact and internalGroupContact to be preloaded.")
    }

    const to = this.buildTo(this.recipients)

    const data = {
      identifier: `#ISA-${id}`,
      title,
      firstNationName: this.buildFirstNationName(externalGroupContact),
      departmentName: internalGroupContact?.department ?? "the Government of Yukon",
      daysBeforeExpiry: this.daysBeforeExpiry,
      expiresOn: this.attributes.expiresOn,
      informationSharingAgreementId: id,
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

  private buildFirstNationName(externalGroupContact: User | null): string {
    const externalOrganization = externalGroupContact?.externalOrganization
    if (isUndefined(externalOrganization) && !isNil(externalGroupContact)) {
      throw new Error("Expected externalGroupContact.externalOrganization to be preloaded.")
    }

    return externalOrganization?.name ?? "the Yukon First Nation or Indigenous Government"
  }
}

export default NotifyOfUpcomingExpiryMailer
