import { APPLICATION_NAME } from "@/config"

import { User } from "@/models"
import ApplicationMailer from "@/mailers/application-mailer"

export class NotifyAdminsOfCreatedUserMailer extends ApplicationMailer {
  constructor(
    private user: User,
    private recipients: User[],
    private currentUser: User
  ) {
    super(__filename)
  }

  async perform() {
    const { displayName, email, isExternal } = this.user
    const userType = isExternal === true ? "external" : "Yukon Government"
    const subject = `${APPLICATION_NAME}: A new ${userType} user was added`

    const to = this.buildTo(this.recipients)

    const data = {
      displayName,
      email,
      userType,
      createdBy: this.currentUser.displayName,
    }

    return this.mail({ to, subject }, data)
  }
}

export default NotifyAdminsOfCreatedUserMailer
