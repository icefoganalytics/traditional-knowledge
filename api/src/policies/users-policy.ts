import { Attributes, FindOptions, Op } from "@sequelize/core"
import { isNil } from "lodash"

import { Path } from "@/utils/deep-pick"
import { User } from "@/models"
import { ALL_RECORDS_SCOPE, PolicyFactory } from "@/policies/base-policy"

export class UsersPolicy extends PolicyFactory(User) {
  show(): boolean {
    return true
  }

  create(): boolean {
    return this.user.canManageUser(this.record)
  }

  update(): boolean {
    if (this.user.id === this.record.id) return true

    return this.user.canManageUser(this.record)
  }

  /** Removing a user from the app entirely is for System Admins only. See TK-24. */
  destroy(): boolean {
    return this.user.isSystemAdmin
  }

  permittedAttributes(): Path[] {
    const attributes: (keyof Attributes<User>)[] = [
      "firstName",
      "lastName",
      "displayName",
      "title",
      "department",
      "division",
      "branch",
      "unit",
      "phoneNumber",
      "emailNotificationsEnabled",
    ]

    if (this.user.canManageUser(this.record)) {
      attributes.push("email", "roles", "externalOrganizationId")
    }

    return attributes
  }

  permittedAttributesForCreate(): Path[] {
    return ["isExternal", ...this.permittedAttributes()]
  }

  /**
   * YG staff administering users see every record. Everyone else sees a directory:
   * active users only, and an external user additionally sees only their own
   * organization's people, never another First Nation's. A First Nation External Admin
   * also sees their own First Nation's deactivated users, so they can manage them. The
   * contact autocompletes in the agreement forms read through this scope, so it stays
   * permissive enough for them. See TK-24.
   */
  static policyScope(user: User): FindOptions<Attributes<User>> {
    if (user.isSystemAdmin) return ALL_RECORDS_SCOPE
    if (!user.isExternal && (user.isAdmin || user.isExternalAdmin)) return ALL_RECORDS_SCOPE

    const visibleToEveryone = {
      deactivatedAt: {
        [Op.is]: null,
      },
    }

    if (!user.isExternal) {
      return { where: visibleToEveryone }
    }

    const directory = {
      ...visibleToEveryone,
      [Op.or]: [
        { isExternal: false },
        { externalOrganizationId: user.externalOrganizationId },
        { id: user.id },
      ],
    }

    if (!user.isExternalAdmin || isNil(user.externalOrganizationId)) {
      return { where: directory }
    }

    return {
      where: {
        [Op.or]: [
          directory,
          {
            isExternal: true,
            externalOrganizationId: user.externalOrganizationId,
          },
        ],
      },
    }
  }
}

export default UsersPolicy
