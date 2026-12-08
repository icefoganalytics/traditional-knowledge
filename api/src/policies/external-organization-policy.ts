import { Attributes, FindOptions } from "@sequelize/core"
import { isNil } from "lodash"

import { type Path } from "@/utils/deep-pick"

import { ExternalOrganization, User } from "@/models"
import { ALL_RECORDS_SCOPE, NO_RECORDS_SCOPE, PolicyFactory } from "@/policies/base-policy"

/**
 * External users see only their own First Nation, which the external user forms need.
 * Managing First Nations is system configuration, for System Admins only. See TK-24.
 */
export class ExternalOrganizationPolicy extends PolicyFactory(ExternalOrganization) {
  show(): boolean {
    if (this.user.isExternal) return this.record.id === this.user.externalOrganizationId

    return true
  }

  create(): boolean {
    if (this.user.isSystemAdmin) return true

    return false
  }

  update(): boolean {
    if (this.user.isSystemAdmin) return true

    return false
  }

  destroy(): boolean {
    if (this.user.isSystemAdmin) return true

    return false
  }

  permittedAttributes(): Path[] {
    return ["name"]
  }

  permittedAttributesForCreate(): Path[] {
    return [...this.permittedAttributes()]
  }

  static policyScope(user: User): FindOptions<Attributes<ExternalOrganization>> {
    if (!user.isExternal) {
      return ALL_RECORDS_SCOPE
    }

    if (isNil(user.externalOrganizationId)) {
      return NO_RECORDS_SCOPE
    }

    return {
      where: {
        id: user.externalOrganizationId,
      },
    }
  }
}
