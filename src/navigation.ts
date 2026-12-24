import type {Status} from './contracts';
export type View = 'overview' | 'proposals' | 'schedule' | 'venues' | 'analytics' | 'access';
export interface WorkspaceRoute {view: View; status?: Status; selected?: string}
const statuses: Status[] = ['pending','under_consideration','approved','rejected'];
export function readRoute(hash=window.location.hash): WorkspaceRoute {
  const [rawView, query=''] = hash.replace(/^#\/?/, '').split('?');
  const view: View = rawView==='proposals'||rawView==='schedule'||rawView==='venues'||rawView==='analytics'||rawView==='access'?rawView:'overview';
  const params = new URLSearchParams(query);
  const status=params.get('status') as Status|null;
  const selected=params.get('proposal');
  return {view, ...(view==='proposals'&&status&&statuses.includes(status)?{status}:{}),
    ...(view!=='access'&&view!=='venues'&&view!=='analytics'&&selected&&/^[a-f\d]{8}-[a-f\d]{4}-[a-f\d]{4}-[a-f\d]{4}-[a-f\d]{12}$/i.test(selected)?{selected}: {})};
}
export function routeHash(route:WorkspaceRoute) {
  const params = new URLSearchParams();
  if(route.view==='proposals'&&route.status)params.set('status',route.status);
  if(route.selected)params.set('proposal',route.selected);
  return '#/'+route.view+(params.size?'?'+params.toString():'');
}
