import { isNil, isUndefined, pick } from "lodash"

import { formatDate } from "@/utils/formatters"

import { type PolicyAsReference } from "@/policies/base-policy"
import { InformationSharingAgreement, type Group, type User } from "@/models"
import BaseSerializer from "@/serializers/base-serializer"
import { Groups } from "@/serializers"
import { InformationSharingAgreementPolicy } from "@/policies"

export type InformationSharingAgreementAsIndex = Pick<
  InformationSharingAgreement,
  | "id"
  | "creatorId"
  | "externalGroupId"
  | "externalGroupContactId"
  | "internalGroupId"
  | "internalGroupContactId"
  | "status"
  | "title"
  | "createdAt"
  | "updatedAt"
> & {
  startDate: string | null
  endDate: string | null
} & {
  /**
   * An agreement's groups are part of its record, so whoever may read the agreement sees
   * their names, whether or not they may open the groups themselves. See TK-24.
   */
  externalGroup: Groups.AsReference | null
  internalGroup: Groups.AsReference | null
  policy: PolicyAsReference
}

export class IndexSerializer extends BaseSerializer<InformationSharingAgreement> {
  constructor(
    protected record: InformationSharingAgreement,
    protected currentUser: User
  ) {
    super(record)
  }

  perform(): InformationSharingAgreementAsIndex {
    const { startDate, endDate } = this.record
    const formattedStartDate = formatDate(startDate)
    const formattedEndDate = formatDate(endDate)

    const serializedPolicy = this.serializePolicy(this.record, this.currentUser)
    const { externalGroup, internalGroup } = this.record
    if (isUndefined(externalGroup) || isUndefined(internalGroup)) {
      throw new Error("Expected externalGroup and internalGroup associations to be pre-loaded")
    }

    return {
      ...pick(this.record, [
        "id",
        "creatorId",
        "externalGroupId",
        "externalGroupContactId",
        "internalGroupId",
        "internalGroupContactId",
        "status",
        "title",
        "createdAt",
        "updatedAt",
      ]),
      startDate: formattedStartDate,
      endDate: formattedEndDate,
      externalGroup: this.serializeGroup(externalGroup),
      internalGroup: this.serializeGroup(internalGroup),
      policy: serializedPolicy,
    }
  }

  private serializeGroup(group: Group | null): Groups.AsReference | null {
    if (isNil(group)) return null

    return Groups.ReferenceSerializer.perform(group)
  }

  private serializePolicy(
    record: InformationSharingAgreement,
    currentUser: User
  ): PolicyAsReference {
    return new InformationSharingAgreementPolicy(currentUser, record).toJSON()
  }
}

export default IndexSerializer
