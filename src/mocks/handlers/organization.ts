import { http, HttpResponse } from 'msw';
import { mockDepartments, mockMembers, mockPositions } from '../data/organization';

const ok = (data: unknown) => HttpResponse.json({ code: 200, message: 'success', data });

export const organizationHandlers = [
  http.get('/api/organization/departments', ({ request }) => {
    const keyword = new URL(request.url).searchParams.get('keyword');
    return ok(mockDepartments.filter((item) => !keyword || item.name.includes(keyword) || item.code.includes(keyword)));
  }),
  http.get('/api/organization/positions', ({ request }) => {
    const keyword = new URL(request.url).searchParams.get('keyword');
    return ok(mockPositions.filter((item) => !keyword || item.name.includes(keyword) || item.code.includes(keyword)));
  }),
  http.get('/api/organization/members', ({ request }) => {
    const keyword = new URL(request.url).searchParams.get('keyword');
    return ok(mockMembers.filter((item) =>
      !keyword
      || item.realName.includes(keyword)
      || item.username.includes(keyword)
      || item.email?.includes(keyword)));
  }),
];
