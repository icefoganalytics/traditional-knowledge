import { type RouteRecordRaw } from "vue-router"

const routes: RouteRecordRaw[] = [
  {
    path: "/",
    name: "SignInPage",
    component: () => import("@/pages/SignInPage.vue"),
    meta: { requiresAuth: false, title: "Sign in" },
  },
  {
    path: "/callback",
    name: "CallbackPage",
    component: () => import("@/pages/CallbackPage.vue"),
    meta: { requiresAuth: false },
  },
  {
    path: "/",
    component: () => import("@/layouts/DefaultLayout.vue"),
    children: [
      /* {
        path: "",
        redirect: "dashboard",
      }, */
      {
        path: "dashboard",
        name: "DashboardPage",
        component: () => import("@/pages/DashboardPage.vue"),
        meta: { title: "Home" },
      },
      {
        path: "profile",
        name: "ProfilePage",
        component: () => import("@/pages/ProfilePage.vue"),
        meta: { title: "My Profile" },
      },
      {
        name: "NotificationsPage",
        path: "notifications",
        component: () => import("@/pages/NotificationsPage.vue"),
        meta: {
          title: "Notifications",
        },
      },
      {
        path: "sharing-agreements",
        name: "InformationSharingAgreementsPage",
        component: () => import("@/pages/InformationSharingAgreementsPage.vue"),
      },
      {
        path: "sharing-agreements/new",
        name: "information-sharing-agreements/InformationSharingAgreementNewPage",
        component: () =>
          import("@/pages/information-sharing-agreements/InformationSharingAgreementNewPage.vue"),
      },
      {
        path: "sharing-agreements/:informationSharingAgreementId",
        name: "information-sharing-agreements/InformationSharingAgreementPage",
        component: () =>
          import("@/pages/information-sharing-agreements/InformationSharingAgreementPage.vue"),
        props: true,
        meta: { title: "Add TK to ISA" },
      },
      {
        path: "sharing-agreements/:informationSharingAgreementId/knowledge-items/:informationSharingAgreementKnowledgeItemId",
        component: () =>
          import("@/pages/information-sharing-agreements/InformationSharingAgreementKnowledgeItemPage.vue"),
        props: true,
        children: [
          {
            path: "",
            name: "information-sharing-agreements/InformationSharingAgreementKnowledgeItemPage",
            redirect: {
              name: "information-sharing-agreements/InformationSharingAgreementKnowledgeItemInformationSharingAgreementsPage",
            },
          },
          {
            path: "sharing-agreements",
            name: "information-sharing-agreements/InformationSharingAgreementKnowledgeItemInformationSharingAgreementsPage",
            component: () =>
              import("@/pages/information-sharing-agreements/InformationSharingAgreementKnowledgeItemInformationSharingAgreementsPage.vue"),
            props: true,
          },
          {
            path: "users-with-access",
            name: "information-sharing-agreements/InformationSharingAgreementKnowledgeItemUsersWithAccessPage",
            component: () =>
              import("@/pages/information-sharing-agreements/InformationSharingAgreementKnowledgeItemUsersWithAccessPage.vue"),
            props: true,
          },
        ],
      },
      {
        path: "sharing-agreements/:informationSharingAgreementId/sign",
        name: "information-sharing-agreements/InformationSharingAgreementSignPage",
        component: () =>
          import("@/pages/information-sharing-agreements/InformationSharingAgreementSignPage.vue"),
        props: true,
      },
      {
        path: "sharing-agreements/:informationSharingAgreementId/edit",
        component: () => import("@/layouts/InformationSharingAgreementEditLayout.vue"),
        props: true,
        children: [
          {
            path: "",
            name: "information-sharing-agreements/InformationSharingAgreementEditPage",
            component: () =>
              import("@/pages/information-sharing-agreements/InformationSharingAgreementEditPage.vue"),
            props: true,
          },
          {
            path: "edit-basic-information",
            name: "information-sharing-agreements/InformationSharingAgreementEditBasicInformationPage",
            component: () =>
              import("@/pages/information-sharing-agreements/InformationSharingAgreementEditBasicInformationPage.vue"),
            props: true,
          },
          {
            path: "edit-duration",
            name: "information-sharing-agreements/InformationSharingAgreementEditDurationPage",
            component: () =>
              import("@/pages/information-sharing-agreements/InformationSharingAgreementEditDurationPage.vue"),
            props: true,
          },
          {
            path: "edit-access",
            name: "information-sharing-agreements/InformationSharingAgreementEditAccessPage",
            component: () =>
              import("@/pages/information-sharing-agreements/InformationSharingAgreementEditAccessPage.vue"),
            props: true,
          },
          {
            path: "edit-confidentiality",
            name: "information-sharing-agreements/InformationSharingAgreementEditConfidentialityPage",
            component: () =>
              import("@/pages/information-sharing-agreements/InformationSharingAgreementEditConfidentialityPage.vue"),
            props: true,
          },
          {
            path: "edit-additional-details",
            name: "information-sharing-agreements/InformationSharingAgreementEditAdditionalDetailsPage",
            component: () =>
              import("@/pages/information-sharing-agreements/InformationSharingAgreementEditAdditionalDetailsPage.vue"),
            props: true,
          },
        ],
      },
      {
        path: "administration",
        children: [
          {
            path: "",
            redirect: "/administration/dashboard",
          },
          {
            path: "dashboard",
            name: "administration/DashboardPage",
            component: () => import("@/pages/administration/DashboardPage.vue"),
          },
          {
            path: "retentions",
            name: "administration/RetentionsPage",
            component: () => import("@/pages/administration/RetentionsPage.vue"),
            meta: { requiresSystemAdmin: true },
          },
          {
            path: "retentions/new",
            name: "administration/RetentionNewPage",
            component: () => import("@/pages/administration/retentions/RetentionNewPage.vue"),
            meta: { requiresSystemAdmin: true },
          },
          {
            path: "retentions/:retentionId/edit",
            name: "administration/RetentionEditPage",
            component: () => import("@/pages/administration/retentions/RetentionEditPage.vue"),
            props: true,
            meta: { requiresSystemAdmin: true },
          },
          {
            path: "categories",
            name: "administration/CategoriesPage",
            component: () => import("@/pages/administration/CategoriesPage.vue"),
            meta: { requiresSystemAdmin: true },
          },
          {
            path: "categories/new",
            name: "administration/CategoryNewPage",
            component: () => import("@/pages/administration/categories/CategoryNewPage.vue"),
            meta: { requiresSystemAdmin: true },
          },
          {
            path: "categories/:categoryId/edit",
            name: "administration/CategoryEditPage",
            component: () => import("@/pages/administration/categories/CategoryEditPage.vue"),
            props: true,
            meta: { requiresSystemAdmin: true },
          },
          {
            path: "groups",
            name: "administration/GroupsPage",
            component: () => import("@/pages/administration/GroupsPage.vue"),
          },
          {
            path: "groups/new",
            name: "administration/groups/GroupNewPage",
            component: () => import("@/pages/administration/groups/GroupNewPage.vue"),
          },
          {
            path: "groups/:groupId",
            component: () => import("@/pages/administration/groups/GroupPage.vue"),
            props: true,
            children: [
              {
                path: "",
                name: "administration/groups/GroupPage",
                redirect: {
                  name: "administration/groups/GroupUsersPage",
                },
              },
              {
                path: "users",
                name: "administration/groups/GroupUsersPage",
                component: () => import("@/pages/administration/groups/GroupUsersPage.vue"),
                props: true,
              },
              {
                path: "users/new",
                name: "administration/groups/GroupUserNewPage",
                component: () => import("@/pages/administration/groups/GroupUserNewPage.vue"),
                props: true,
              },
            ],
          },
          {
            path: "groups/:groupId/edit",
            name: "administration/groups/GroupEditPage",
            component: () => import("@/pages/administration/groups/GroupEditPage.vue"),
            props: true,
          },
          {
            path: "sharing-agreements",
            name: "administration/InformationSharingAgreementsPage",
            component: () => import("@/pages/administration/InformationSharingAgreementsPage.vue"),
          },
          {
            path: "sharing-agreements/:informationSharingAgreementId",
            component: () =>
              import("@/pages/administration/information-sharing-agreements/InformationSharingAgreementPage.vue"),
            props: true,
            children: [
              {
                path: "",
                name: "administration/information-sharing-agreements/InformationSharingAgreementPage",
                redirect: {
                  name: "administration/information-sharing-agreements/InformationSharingAgreementAccessGrantsPage",
                },
              },
              {
                path: "access-grants",
                name: "administration/information-sharing-agreements/InformationSharingAgreementAccessGrantsPage",
                component: () =>
                  import("@/pages/administration/information-sharing-agreements/InformationSharingAgreementAccessGrantsPage.vue"),
                props: true,
              },
              {
                path: "audits",
                name: "administration/information-sharing-agreements/InformationSharingAgreementAuditsPage",
                component: () =>
                  import("@/pages/administration/information-sharing-agreements/InformationSharingAgreementAuditsPage.vue"),
                props: true,
              },
              {
                path: "access-grants/new",
                name: "administration/information-sharing-agreements/InformationSharingAgreementAccessGrantNewPage",
                component: () =>
                  import("@/pages/administration/information-sharing-agreements/InformationSharingAgreementAccessGrantNewPage.vue"),
                props: true,
              },
            ],
          },
          {
            path: "users",
            name: "users/UsersPage",
            component: () => import("@/pages/users/UsersPage.vue"),
          },
          {
            path: "users/internal-new",
            name: "users/UserInternalNewPage",
            component: () => import("@/pages/users/UserInternalNewPage.vue"),
          },
          {
            path: "users/external-new",
            name: "users/UserExternalNewPage",
            component: () => import("@/pages/users/UserExternalNewPage.vue"),
          },
          {
            path: "external-organizations",
            name: "admin/ExternalOrganizationsPage",
            component: () =>
              import("@/pages/admin/external-organizations/ExternalOrganizationsPage.vue"),
            meta: { requiresSystemAdmin: true },
          },
          {
            path: "external-organizations/new",
            name: "admin/ExternalOrganizationsNewPage",
            component: () =>
              import("@/pages/admin/external-organizations/ExternalOrganizationsNewPage.vue"),
            meta: { requiresSystemAdmin: true },
          },
          {
            path: "external-organizations/:externalOrganizationId/edit",
            name: "admin/ExternalOrganizationsEditPage",
            component: () =>
              import("@/pages/admin/external-organizations/ExternalOrganizationsEditPage.vue"),
            props: true,
            meta: { requiresSystemAdmin: true },
          },
          {
            path: "internal-users/:userId/edit",
            name: "users/UserInternalEditPage",
            component: () => import("@/pages/users/UserInternalEditPage.vue"),
            props: true,
          },
          {
            path: "external-users/:userId/edit",
            name: "users/UserExternalEditPage",
            component: () => import("@/pages/users/UserExternalEditPage.vue"),
            props: true,
          },
        ],
      },
      {
        path: "knowledge-items",
        name: "knowledge-items/KnowledgeItemListPage",
        component: () => import("@/pages/knowledge-items/KnowledgeItemListPage.vue"),
        meta: { title: "Traditional Knowledge" },
        props: true,
      },
      {
        path: "knowledge-items/new",
        name: "knowledge-items/KnowledgeItemNewPage",
        component: () => import("@/pages/knowledge-items/KnowledgeItemNewPage.vue"),
        meta: { title: "Add TK" },
      },
      {
        path: "knowledge-items/:knowledgeItemId",
        component: () => import("@/pages/knowledge-items/KnowledgeItemPage.vue"),
        props: true,
        children: [
          {
            path: "",
            name: "knowledge-items/KnowledgeItemPage",
            redirect: {
              name: "knowledge-items/KnowledgeItemInformationSharingAgreementsPage",
            },
          },
          {
            path: "sharing-agreements",
            name: "knowledge-items/KnowledgeItemInformationSharingAgreementsPage",
            component: () =>
              import("@/pages/knowledge-items/KnowledgeItemInformationSharingAgreementsPage.vue"),
            props: true,
          },
          {
            path: "users-with-access",
            name: "knowledge-items/KnowledgeItemUsersWithAccessPage",
            component: () => import("@/pages/knowledge-items/KnowledgeItemUsersWithAccessPage.vue"),
            props: true,
          },
        ],
      },
    ],
  },
  {
    path: "/status",
    name: "StatusPage",
    component: () => import("@/pages/StatusPage.vue"),
    meta: { requiresAuth: false },
  },
  {
    path: "/errors/unauthorized",
    name: "UnauthorizedPage",
    component: () => import("@/pages/UnauthorizedPage.vue"),
    meta: { requiresAuth: false },
  },
  {
    path: "/errors/forbidden",
    name: "ForbiddenPage",
    component: () => import("@/pages/ForbiddenPage.vue"),
    meta: { requiresAuth: false },
  },
  {
    path: "/errors/server-error",
    name: "ServerErrorPage",
    component: () => import("@/pages/ServerErrorPage.vue"),
    meta: { requiresAuth: false },
  },
  {
    path: "/errors/maintenance",
    name: "MaintenancePage",
    component: () => import("@/pages/MaintenancePage.vue"),
    meta: { requiresAuth: false },
  },
  {
    path: "/:pathMatch(.*)*",
    name: "NotFoundPage",
    component: () => import("@/pages/NotFoundPage.vue"),
    meta: { requiresAuth: false },
  },
]

export default routes
