import { createRootRoute, createRoute, createRouter, Outlet } from "@tanstack/react-router"
import { CaseNotFoundView } from "./pages/CaseNotFoundView"
import { CasePage, loadCase } from "./pages/CasePage"
import { StartPage } from "./pages/StartPage"

const rootRoute = createRootRoute({ component: Outlet })

const startRoute = createRoute({ getParentRoute: () => rootRoute, path: "/", component: StartPage })

const caseRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/case/$caseId",
  loader: ({ params }) => loadCase(params.caseId),
  component: CasePage,
  errorComponent: CaseNotFoundView,
})

export const router = createRouter({ routeTree: rootRoute.addChildren([startRoute, caseRoute]) })

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router
  }
}
