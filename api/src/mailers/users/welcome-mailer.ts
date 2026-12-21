import { User } from "@/models"
import ApplicationMailer from "@/mailers/application-mailer"

const SUPPORT_EMAIL = "TKVault.admin@yukon.ca"

export class WelcomeMailer extends ApplicationMailer {
  constructor(private user: User) {
    super(__filename)
  }

  async perform() {
    const to = this.buildTo([this.user])
    const subject = "Welcome to the Traditional Knowledge Vault"

    const data = {
      firstName: this.user.firstName,
      supportEmail: SUPPORT_EMAIL,
    }

    return this.mail({ to, subject }, data)
  }
}

export default WelcomeMailer
