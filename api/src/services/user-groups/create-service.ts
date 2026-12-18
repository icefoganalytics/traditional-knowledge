import { type Attributes, type WhereOptions } from "@sequelize/core"
import { isNil } from "lodash"

import db, {
  Group,
  InformationSharingAgreement,
  InformationSharingAgreementAccessGrant,
  User,
  UserGroup,
} from "@/models"
import BaseService from "@/services/base-service"
import { Notifications, InformationSharingAgreementAccessGrants } from "@/services"

export type UserGroupCreationAttributes = Partial<Attributes<UserGroup>>

export class CreateService extends BaseService {
  constructor(
    private attributes: UserGroupCreationAttributes,
    private currentUser: User,
    private options: {
      skipAccessGrantCreation?: boolean
    } = {}
  ) {
    super()
  }

  async perform(): Promise<UserGroup> {
    const { userId, groupId, ...optionalAttributes } = this.attributes

    if (isNil(userId)) {
      throw new Error("User ID is required")
    }

    if (isNil(groupId)) {
      throw new Error("Group ID is required")
    }

    return db.transaction(async () => {
      const userGroup = await UserGroup.create({
        ...optionalAttributes,
        userId,
        groupId,
        creatorId: this.currentUser.id,
      })

      const user = await this.loadUser(userId)
      const group = await this.loadGroup(groupId)

      if (!this.options.skipAccessGrantCreation) {
        await this.createAccessGrantsForGroupMembership(userGroup, user, group)
      }

      await Notifications.UserGroups.AddedService.perform(user, group, this.currentUser)

      return userGroup
    })
  }

  private async loadUser(userId: number): Promise<User> {
    const user = await User.findByPk(userId)
    if (isNil(user)) {
      throw new Error(`User with ID ${userId} not found`)
    }
    return user
  }

  private async loadGroup(groupId: number): Promise<Group> {
    const group = await Group.findByPk(groupId)
    if (isNil(group)) {
      throw new Error(`Group with ID ${groupId} not found`)
    }
    return group
  }

  private async createAccessGrantsForGroupMembership(
    userGroup: UserGroup,
    user: User,
    group: Group
  ) {
    const where: WhereOptions<InformationSharingAgreement> = {}
    if (group.isExternal) {
      where.externalGroupId = group.id
    } else {
      where.internalGroupId = group.id
    }
    await InformationSharingAgreement.findEach(
      {
        where,
      },
      async (informationSharingAgreement) => {
        await this.ensureAccessGrantFor(
          informationSharingAgreement.id,
          group.id,
          user.id,
          userGroup.isAdmin,
          group.isExternal
        )
      }
    )
  }

  private async ensureAccessGrantFor(
    informationSharingAgreementId: number,
    groupId: number,
    userId: number,
    isAdmin: boolean,
    isExternalGroup: boolean
  ): Promise<InformationSharingAgreementAccessGrant | void> {
    // TODO: reflect if this should just be a "create" operation?
    const existingAccessGrant = await InformationSharingAgreementAccessGrant.findOne({
      where: {
        informationSharingAgreementId,
        groupId,
        userId,
      },
    })
    if (existingAccessGrant) return

    const accessLevel = InformationSharingAgreementAccessGrant.defaultAccessLevelFor(
      isAdmin,
      isExternalGroup
    )

    return InformationSharingAgreementAccessGrants.CreateService.perform(
      {
        informationSharingAgreementId,
        groupId,
        userId,
        accessLevel,
      },
      this.currentUser,
      { skipUserGroupCreation: true }
    )
  }
}

export default CreateService
