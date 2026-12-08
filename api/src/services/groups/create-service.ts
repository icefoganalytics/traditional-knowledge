import { Attributes } from "@sequelize/core"
import { isNil } from "lodash"

import db, { User, Group, UserGroup } from "@/models"
import BaseService from "@/services/base-service"

export type GroupCreationAttributes = Partial<Attributes<Group>>

export class CreateService extends BaseService {
  constructor(
    private attributes: GroupCreationAttributes,
    private currentUser: User,
    private options: {
      /** A Group Admin who creates a group administers it. See TK-24. */
      addCreatorAsAdmin?: boolean
    } = {}
  ) {
    super()
  }

  async perform(): Promise<Group> {
    const { name, ...optionalAttributes } = this.attributes

    if (isNil(name)) {
      throw new Error("Name is required")
    }

    return db.transaction(async () => {
      const group = await Group.create({
        creatorId: this.currentUser.id,
        name,
        ...optionalAttributes,
      })

      if (this.options.addCreatorAsAdmin) {
        await UserGroup.create({
          userId: this.currentUser.id,
          groupId: group.id,
          creatorId: this.currentUser.id,
          isAdmin: true,
        })
      }

      return group
    })
  }
}

export default CreateService
