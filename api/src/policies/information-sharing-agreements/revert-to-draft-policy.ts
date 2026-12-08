import { InformationSharingAgreement } from "@/models"
import { PolicyFactory } from "@/policies/base-policy"

/**
 * Reverting removes the ISA Groups, so only those who may edit the resulting draft may
 * revert: its creator and System Admins. See TK-24 and DraftStatePolicy.
 */
export class RevertToDraftPolicy extends PolicyFactory(InformationSharingAgreement) {
  create(): boolean {
    if (!this.record.isSigned()) return false

    if (this.user.isSystemAdmin) return true
    if (this.user.id === this.record.creatorId) return true

    return false
  }
}
