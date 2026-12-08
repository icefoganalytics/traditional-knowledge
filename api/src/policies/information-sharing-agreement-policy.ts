import { type Attributes, type FindOptions, Op, sql } from "@sequelize/core"

import { type Path } from "@/utils/deep-pick"

import { InformationSharingAgreement, User } from "@/models"
import { ALL_RECORDS_SCOPE, BasePolicy, PolicyFactory } from "@/policies/base-policy"
import {
  DraftStatePolicy,
  GenericStatePolicy,
  SignedStatePolicy,
} from "@/policies/information-sharing-agreements"

export class InformationSharingAgreementPolicy extends PolicyFactory(InformationSharingAgreement) {
  show(): boolean {
    return this.policyByState.show()
  }

  create(): boolean {
    if (this.user.isExternal) {
      return false
    }

    return true
  }

  update(): boolean {
    return this.policyByState.update()
  }

  destroy(): boolean {
    return this.policyByState.destroy()
  }

  permittedAttributes(): Path[] {
    return this.policyByState.permittedAttributes()
  }

  permittedAttributesForCreate(): Path[] {
    return this.policyByState.permittedAttributesForCreate()
  }

  static policyScope(user: User): FindOptions<Attributes<InformationSharingAgreement>> {
    if (user.isSystemAdmin) {
      return ALL_RECORDS_SCOPE
    }

    if (user.isExternal) {
      // An agreement belongs to the First Nation of its external contact. Deleted users
      // still count, so the agreement stays with its First Nation. Values are
      // interpolated, not replaced, so the scope can be spread into an include. See TK-24.
      const firstNationUserIds = sql`
        (
          SELECT
            users.id
          FROM
            users
          WHERE
            users.external_organization_id = ${user.externalOrganizationId}
        )
      `
      return {
        where: {
          status: {
            [Op.ne]: InformationSharingAgreement.Status.DRAFT,
          },
          externalGroupContactId: {
            [Op.in]: firstNationUserIds,
          },
        },
      }
    }

    // Every internal Yukon Government employee can see every agreement that is no
    // longer a draft, plus their own drafts. This exposes the agreement metadata only;
    // the Knowledge Items shared under it stay restricted to those with an access
    // grant, enforced by KnowledgeItemsPolicy. See TK-24.
    return {
      where: {
        [Op.or]: [
          {
            status: InformationSharingAgreement.Status.DRAFT,
            creatorId: user.id,
          },
          {
            status: {
              [Op.ne]: InformationSharingAgreement.Status.DRAFT,
            },
          },
        ],
      },
    }
  }

  protected get policyByState(): BasePolicy<InformationSharingAgreement> {
    switch (this.record.status) {
      case InformationSharingAgreement.Status.DRAFT:
        return new DraftStatePolicy(this.user, this.record)
      case InformationSharingAgreement.Status.SIGNED:
        return new SignedStatePolicy(this.user, this.record)
      default:
        return new GenericStatePolicy(this.user, this.record)
    }
  }
}

export default InformationSharingAgreementPolicy
