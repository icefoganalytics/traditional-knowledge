import { Attributes, FindOptions, Op, sql } from "@sequelize/core"

import { Path } from "@/utils/deep-pick"
import { Group, User } from "@/models"
import { ALL_RECORDS_SCOPE, PolicyFactory } from "@/policies/base-policy"

/**
 * Internal Group Admins see every group and other internal users only internal groups.
 * External Group Admins see their own First Nation's groups and other external users only
 * the groups they belong to. Group Admins create groups of their own kind and edit the
 * groups they administer. See TK-24.
 */
export class GroupPolicy extends PolicyFactory(Group) {
  show(): boolean {
    if (this.user.isSystemAdmin) return true
    if (this.user.isInternalGroupAdmin) return true
    if (!this.user.isExternal) return !this.record.isExternal
    if (this.user.isMemberOfGroup(this.record.id)) return true
    if (this.user.isExternalGroupAdmin && this.user.isFirstNationGroup(this.record.id)) {
      return true
    }

    return false
  }

  create(): boolean {
    if (this.user.isSystemAdmin) return true
    if (this.user.isGroupAdmin && this.record.isExternal === this.user.isExternal) return true

    return false
  }

  update(): boolean {
    if (this.user.isSystemAdmin) return true
    if (this.user.isGroupAdminOf(this.record.id)) return true

    return false
  }

  destroy(): boolean {
    if (this.user.isSystemAdmin) return true

    return false
  }

  permittedAttributes(): Path[] {
    return ["name", "acronym", "description"]
  }

  permittedAttributesForCreate(): Path[] {
    return ["isExternal", ...this.permittedAttributes()]
  }

  static policyScope(user: User): FindOptions<Attributes<Group>> {
    if (user.isSystemAdmin || user.isInternalGroupAdmin) {
      return ALL_RECORDS_SCOPE
    }

    if (!user.isExternal) {
      return {
        where: {
          isExternal: false,
        },
      }
    }

    // Values are interpolated, not replaced, so the scope can be spread into an include.
    if (user.isExternalGroupAdmin) {
      const firstNationGroupIds = sql`
        (
          SELECT
            user_groups.group_id
          FROM
            user_groups
            INNER JOIN users ON users.id = user_groups.user_id
          WHERE
            user_groups.deleted_at IS NULL
            AND users.external_organization_id = ${user.externalOrganizationId}
        )
      `
      return {
        where: {
          id: {
            [Op.in]: firstNationGroupIds,
          },
        },
      }
    }

    const memberGroupIds = sql`
      (
        SELECT
          user_groups.group_id
        FROM
          user_groups
        WHERE
          user_groups.deleted_at IS NULL
          AND user_groups.user_id = ${user.id}
      )
    `
    return {
      where: {
        id: {
          [Op.in]: memberGroupIds,
        },
      },
    }
  }
}

export default GroupPolicy
