import { APPLICATION_NAME } from "@/config"

import { Group, User } from "@/models"
import ApplicationMailer from "@/mailers/application-mailer"

export class NotifyAdminsOfRemovedUserMailer extends ApplicationMailer {
  constructor(
    private group: Group,
    private user: User,
    private recipients: User[]
  ) {
    super(__filename)
  }

  async perform() {
    const { name: groupName } = this.group
    const subject = `${APPLICATION_NAME}: User was removed from a group`

    const to = this.buildTo(this.recipients)

    const { firstName, lastName } = this.user

    const data = {
      groupName,
      firstName,
      lastName,
    }

    return this.mail({ to, subject }, data)
  }
}

export default NotifyAdminsOfRemovedUserMailer
