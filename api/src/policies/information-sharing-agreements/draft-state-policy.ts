import { type Path } from "@/utils/deep-pick"

import GenericStatePolicy from "@/policies/information-sharing-agreements/generic-state-policy"

/**
 * A draft has no ISA Groups yet; they are created on signing. Until then only its creator,
 * who must finish the remaining steps, and System Admins may work on it. Deleting is for
 * System Admins only. See TK-24.
 */
export class DraftStatePolicy extends GenericStatePolicy {
  show(): boolean {
    return this.update()
  }

  update(): boolean {
    if (this.user.isSystemAdmin) return true
    if (this.user.id === this.record.creatorId) return true

    return false
  }

  destroy(): boolean {
    if (this.user.isSystemAdmin) return true

    return false
  }

  permittedAttributes(): Path[] {
    return [
      "externalGroupContactId",
      "internalGroupContactId",
      "internalGroupSecondaryContactId",
      "identifier",
      "externalGroupInfo",
      "internalGroupInfo",
      "externalGroupContactName",
      "internalGroupContactName",
      "externalGroupContactTitle",
      "internalGroupContactTitle",
      "title",
      "description",
      "purpose",
      "accessLevel",
      "accessLevelDepartmentRestriction",
      "accessLevelBranchRestriction",
      "accessLevelUnitRestriction",
      "hasAdditionalAccessRestrictions",
      "additionalAccessRestrictions",
      "confidentialityType",
      "authorizedApplication",
      "expirationCondition",
      "disclosureNotes",
      "startDate",
      "endDate",
    ]
  }

  permittedAttributesForCreate(): Path[] {
    return [...this.permittedAttributes()]
  }
}

export default DraftStatePolicy
