import { Op } from "@sequelize/core"
import { DateTime } from "luxon"

import logger from "@/utils/logger"
import { InformationSharingAgreement } from "@/models"
import BaseService from "@/services/base-service"
import { Notifications } from "@/services"

/** How many days before expiry each reminder goes out. See TK-74 and TK-5. */
export const REMINDER_DAYS_BEFORE_EXPIRY = [60, 30, 1]

/**
 * Warns an agreement's designated contacts that it is about to expire, since expiry
 * permanently removes the Traditional Knowledge from the Vault.
 *
 * Runs daily. Each reminder is recorded against the agreement so re-running the job,
 * or running two schedulers at once, cannot send the same reminder twice. See TK-6.
 */
export class NotifyOfUpcomingExpiryService extends BaseService {
  async perform(): Promise<void> {
    const today = DateTime.utc().startOf("day")

    for (const daysBefore of REMINDER_DAYS_BEFORE_EXPIRY) {
      const targetDate = today.plus({ days: daysBefore })

      await InformationSharingAgreement.findEach(
        {
          where: {
            status: InformationSharingAgreement.Status.SIGNED,
            // Agreements that end on the completion of a purpose have no date to count
            // down to, so they are not reminded about.
            expirationCondition: {
              [Op.in]: [
                InformationSharingAgreement.ExpirationConditions.EXPIRATION_DATE,
                InformationSharingAgreement.ExpirationConditions
                  .UNDETERMINED_WITH_DEFAULT_EXPIRATION,
              ],
            },
            endDate: {
              [Op.gte]: targetDate.toJSDate(),
              [Op.lt]: targetDate.plus({ days: 1 }).toJSDate(),
            },
          },
          include: [
            {
              association: "externalGroupContact",
              include: ["externalOrganization"],
            },
            "internalGroupContact",
          ],
        },
        async (informationSharingAgreement) => {
          await this.safeAttemptNotify(informationSharingAgreement, daysBefore)
        }
      )
    }
  }

  private async safeAttemptNotify(
    informationSharingAgreement: InformationSharingAgreement,
    daysBefore: number
  ): Promise<void> {
    try {
      await Notifications.InformationSharingAgreements.UpcomingExpiryService.perform(
        informationSharingAgreement,
        daysBefore
      )
    } catch (error) {
      logger.error(
        `Failed to notify of upcoming expiry for information sharing agreement ${informationSharingAgreement.id}: ${error}`,
        { error }
      )
    }
  }
}

export default NotifyOfUpcomingExpiryService
