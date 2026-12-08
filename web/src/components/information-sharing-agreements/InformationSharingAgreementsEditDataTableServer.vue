<template>
  <v-data-table-server
    v-model:items-per-page="perPage"
    v-model:page="page"
    v-model:sort-by="sortBy"
    :headers="headers"
    :items="informationSharingAgreements"
    :items-length="totalCount"
    :loading="isLoading"
    @click:row="
      (_event: unknown, { item }: InformationSharingAgreementTableRow) =>
        goToInformationSharingAgreementPage(item.id)
    "
  >
    <template #item.title="{ item }">
      <strong>{{ item.title }}</strong>
    </template>
    <template #item.externalGroupId="{ item }">
      <em v-if="isNil(item.externalGroup) || isNil(item.externalGroupContactId)"
        >No external group</em
      >
      <template v-else>
        <div>{{ formatGroupName(item.externalGroup) }}</div>
        <div><UserNameText :user-id="item.externalGroupContactId" /></div>
      </template>
    </template>
    <template #item.internalGroupId="{ item }">
      <em v-if="isNil(item.internalGroup) || isNil(item.internalGroupContactId)"
        >No internal group</em
      >
      <template v-else>
        <div>{{ formatGroupName(item.internalGroup) }}</div>
        <div><UserNameText :user-id="item.internalGroupContactId" /></div>
      </template>
    </template>
    <template #item.creatorId="{ item }">
      <UserNameText :user-id="item.creatorId" />
    </template>
    <template #item.actions="{ item }">
      <div class="d-flex justify-end align-center">
        <v-btn
          v-if="item.policy.update"
          :to="{
            name: 'information-sharing-agreements/InformationSharingAgreementEditBasicInformationPage',
            params: {
              informationSharingAgreementId: item.id,
            },
          }"
          :loading="isDeleting"
          title="Edit"
          icon="mdi-pencil"
          size="x-small"
          color="primary"
          variant="outlined"
          @click.stop
        />
        <v-btn
          v-if="item.policy.destroy"
          class="ml-2"
          :loading="isDeleting"
          title="Delete"
          icon="mdi-delete"
          size="x-small"
          color="error"
          variant="outlined"
          @click.stop="confirmThenDelete(item)"
        />

        <div
          v-if="!item.policy.update && !item.policy.destroy"
          class="mx-auto text-caption text-medium-emphasis"
        >
          &mdash;
        </div>
      </div>
    </template>
  </v-data-table-server>
</template>

<script lang="ts" setup>
import { computed, ref } from "vue"
import { useRouter } from "vue-router"
import { useRouteQuery } from "@vueuse/router"
import { useI18n } from "vue-i18n"
import { isNil } from "lodash"

import { formatDate } from "@/utils/formatters"

import { type GroupAsReference } from "@/api/groups-api"
import informationSharingAgreementsApi from "@/api/information-sharing-agreements-api"
import useVuetifySortByToSafeRouteQuery from "@/use/utils/use-vuetify-sort-by-to-safe-route-query"
import useVuetifySortByToSequelizeSafeOrder from "@/use/utils/use-vuetify-sort-by-to-sequelize-safe-order"
import useSnack from "@/use/use-snack"
import useInformationSharingAgreements, {
  type InformationSharingAgreementAsIndex,
  type InformationSharingAgreementWhereOptions,
  type InformationSharingAgreementFiltersOptions,
} from "@/use/use-information-sharing-agreements"

import UserNameText from "@/components/users/UserNameText.vue"

type InformationSharingAgreementTableRow = {
  item: InformationSharingAgreementAsIndex
}

function formatGroupName({ name, acronym }: GroupAsReference): string {
  if (isNil(acronym)) return name

  return `${name} (${acronym})`
}

const props = withDefaults(
  defineProps<{
    filters?: InformationSharingAgreementFiltersOptions
    where?: InformationSharingAgreementWhereOptions
    routeQuerySuffix?: string
  }>(),
  {
    filters: () => ({}),
    where: () => ({}),
    routeQuerySuffix: "",
  }
)

const { t } = useI18n()

const headers = ref([
  {
    title: "Title",
    key: "title",
    minWidth: "300px",
  },
  {
    title: "YFN or Indigenous Government",
    key: "externalGroupId",
  },
  {
    title: "YG Department",
    key: "internalGroupId",
  },
  {
    title: "Status",
    key: "status",
    value: (item: unknown) => {
      const { status } = item as InformationSharingAgreementAsIndex
      return t(`informationSharingAgreement.statuses.${status}`)
    },
  },
  {
    title: "ISA Start Date",
    key: "startDate",
    value: (item: unknown) => {
      const { startDate } = item as InformationSharingAgreementAsIndex
      return formatDate(startDate)
    },
  },
  {
    title: "ISA End Date",
    key: "endDate",
    value: (item: unknown) => {
      const { endDate } = item as InformationSharingAgreementAsIndex
      return formatDate(endDate)
    },
  },
  {
    title: "YG Designated Contact",
    key: "creatorId",
  },
  {
    title: "Actions",
    key: "actions",
    sortable: false,
  },
])

const page = useRouteQuery(`page${props.routeQuerySuffix}`, "1", { transform: Number })
const perPage = useRouteQuery(`perPage${props.routeQuerySuffix}`, "10", { transform: Number })
const sortBy = useVuetifySortByToSafeRouteQuery(`sortBy${props.routeQuerySuffix}`, [
  {
    key: "title",
    order: "asc",
  },
])
const order = useVuetifySortByToSequelizeSafeOrder(sortBy)

const informationSharingAgreementsQuery = computed(() => ({
  filters: props.filters,
  where: props.where,
  order: order.value,
  perPage: perPage.value,
  page: page.value,
}))

const { informationSharingAgreements, totalCount, isLoading, refresh } =
  useInformationSharingAgreements(informationSharingAgreementsQuery)

const router = useRouter()

function goToInformationSharingAgreementPage(informationSharingAgreementId: number) {
  router.push({
    name: "information-sharing-agreements/InformationSharingAgreementPage",
    params: {
      informationSharingAgreementId,
    },
  })
}

const snack = useSnack()
const isDeleting = ref(false)

async function confirmThenDelete(informationSharingAgreement: InformationSharingAgreementAsIndex) {
  const { title } = informationSharingAgreement

  const result = confirm(`Are you sure you want to delete ${title}.`)
  if (result === false) return

  isDeleting.value = true
  try {
    await informationSharingAgreementsApi.delete(informationSharingAgreement.id)
    await refresh()
  } catch (error) {
    console.error(error)
    snack.error(`Failed to delete information sharing agreement: ${error}`)
  } finally {
    isDeleting.value = false
  }
}

defineExpose({
  refresh,
})
</script>
