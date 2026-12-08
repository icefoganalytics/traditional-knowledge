import { Attributes, FindOptions } from "@sequelize/core"
import { isUndefined } from "lodash"

import { Path } from "@/utils/deep-pick"
import { UserGroup, User } from "@/models"
import { PolicyFactory } from "@/policies/base-policy"
import GroupPolicy from "@/policies/group-policy"

/**
 * Memberships are visible wherever their group is. Group Admins manage their own groups'
 * members; groups only take users of their own kind (see UserGroup validators), and an
 * External Group Admin may only add people from their own First Nation. See TK-24.
 */
export class UserGroupPolicy extends PolicyFactory(UserGroup) {
  show(): boolean {
    const { group } = this.record
    if (isUndefined(group)) {
      throw new Error("Expected group association to be pre-loaded")
    }

    return new GroupPolicy(this.user, group).show()
  }

  create(): boolean {
    if (this.user.isSystemAdmin) return true
    if (!this.user.isGroupAdminOf(this.record.groupId)) return false
    if (this.user.isExternal) return this.user.isFromSameFirstNationAs(this.record.userId)

    return true
  }

  update(): boolean {
    if (this.user.isSystemAdmin) return true
    if (this.user.isGroupAdminOf(this.record.groupId)) return true

    return false
  }

  destroy(): boolean {
    if (this.user.isSystemAdmin) return true
    if (this.user.isGroupAdminOf(this.record.groupId)) return true

    return false
  }

  permittedAttributes(): Path[] {
    return ["isAdmin"]
  }

  permittedAttributesForCreate(): Path[] {
    return ["userId", "groupId", ...this.permittedAttributes()]
  }

  static policyScope(user: User): FindOptions<Attributes<UserGroup>> {
    return {
      include: [
        {
          association: "group",
          attributes: [],
          ...GroupPolicy.policyScope(user),
          required: true,
        },
      ],
    }
  }
}

export default UserGroupPolicy
