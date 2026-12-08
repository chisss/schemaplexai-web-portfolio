import { useQuery } from '@tanstack/react-query';
import request from './request';
import type { R } from '@/types/common';

export interface OrganizationUnit {
  id: string;
  code: string;
  name: string;
  parentId?: string;
  managerUserId?: string;
  description?: string;
  sortOrder: number;
  status: string;
  systemDefault: boolean;
}

export interface OrganizationMember {
  id: string;
  username: string;
  realName: string;
  email?: string;
  departmentIds: string[];
  departmentNames: string[];
  positionIds: string[];
  positionNames: string[];
}

export const fetchDepartments = (params?: { keyword?: string; enabledOnly?: boolean }) =>
  request.get<unknown, R<OrganizationUnit[]>>('/organization/departments', { params });

export const fetchPositions = (params?: { keyword?: string; enabledOnly?: boolean }) =>
  request.get<unknown, R<OrganizationUnit[]>>('/organization/positions', { params });

export const fetchOrganizationMembers = (params?: { keyword?: string; size?: number }) =>
  request.get<unknown, R<OrganizationMember[]>>('/organization/members', { params });

export function useDepartments() {
  return useQuery({
    queryKey: ['organization-departments'],
    queryFn: () => fetchDepartments({ enabledOnly: true }),
    select: (response) => response.data,
    staleTime: 60_000,
  });
}

export function usePositions() {
  return useQuery({
    queryKey: ['organization-positions'],
    queryFn: () => fetchPositions({ enabledOnly: true }),
    select: (response) => response.data,
    staleTime: 60_000,
  });
}

export function useOrganizationMembers() {
  return useQuery({
    queryKey: ['organization-members'],
    queryFn: () => fetchOrganizationMembers({ size: 200 }),
    select: (response) => response.data,
    staleTime: 60_000,
  });
}
