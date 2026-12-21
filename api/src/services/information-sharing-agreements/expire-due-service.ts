import { Op } from "@sequelize/core"
import { DateTime } from "luxon"

import logger from "@/utils/logger"
import { InformationSharingAgreement, User } from "@/models"
import BaseService from "@/services/base-service"
import { InformationSharingAgreements } from "@/services"

/**
 * Expires every signed agreement whose end date has arrived. Runs daily; an agreement
 * missed by an earlier run is caught by the next. See TK-5.
 */
export class ExpireDueService extends BaseService {
  async perform(): Promise<void> {
    const systemUser = await User.findOne({
      where: { email: "system.user@yukon.ca" },
      rejectOnEmpty: true,
    })
    const startOfTomorrow = DateTime.utc().startOf("day").plus({ days: 1 })

    await InformationSharingAgreement.findEach(
      {
        where: {
          status: InformationSharingAgreement.Status.SIGNED,
          // Agreements that end on the completion of a purpose have no date to expire on.
          expirationCondition: {
            [Op.in]: [
              InformationSharingAgreement.ExpirationConditions.EXPIRATION_DATE,
              InformationSharingAgreement.ExpirationConditions.UNDETERMINED_WITH_DEFAULT_EXPIRATION,
            ],
          },
          endDate: {
            [Op.lt]: startOfTomorrow.toJSDate(),
          },
        },
      },
      async (informationSharingAgreement) => {
        await this.safeAttemptExpire(informationSharingAgreement, systemUser)
      }
    )
  }

  /** One agreement failing to expire must not stop the others. */
  private async safeAttemptExpire(
    informationSharingAgreement: InformationSharingAgreement,
    systemUser: User
  ): Promise<void> {
    try {
      await InformationSharingAgreements.ExpireService.perform(
        informationSharingAgreement,
        systemUser
      )
    } catch (error) {
      logger.error(
        `Failed to expire information sharing agreement ${informationSharingAgreement.id}: ${error}`,
        { error }
      )
    }
  }
}

export default ExpireDueService
