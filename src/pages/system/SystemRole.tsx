/**
 * 角色管理页面
 * 支持卡片视图和表格列表视图切换
 */
import { memo, useMemo, useState } from 'react';
import {
  Card, Table, Button, Space, Tag, Modal, Form, Input, Drawer, Tree,
  Row, Col, Skeleton, Empty, Popconfirm, Switch, message,
} from 'antd';
import {
  PlusOutlined, AppstoreOutlined, UnorderedListOutlined,
  EditOutlined, DeleteOutlined, TeamOutlined, KeyOutlined,
  FileTextOutlined,
} from '@ant-design/icons';
import { useTranslation } from 'react-i18next';
import PageContainer from '@/components/PageContainer/PageContainer';
import {
  useAllPermissions,
  useCreateRole,
  useDeleteRole,
  useMenuTree,
  useRoles,
  useUpdateRole,
  useUpdateRoleStatus,
} from '@/api/system';
import { useAppStore } from '@/store/useAppStore';
import { useAuthStore } from '@/store/useAuthStore';
import type { Menu, Role } from '@/types/system';
import type { TreeDataNode } from 'antd';

const flattenMenuTree = (items: Menu[]): Menu[] =>
  items.flatMap((item) => [item, ...flattenMenuTree(item.children ?? [])]);

/** 单张角色卡片（提取到组件外避免重复渲染） */
interface RoleCardProps {
  role: Role;
  isDark: boolean;
  canAssign: boolean;
  canUpdate: boolean;
  canDelete: boolean;
  onAssignMenu: (role: Role) => void;
  onEdit: (role: Role) => void;
  onDelete: (id: string) => void;
}

const RoleCard = memo(function RoleCard({ role, isDark, canAssign, canUpdate, canDelete, onAssignMenu, onEdit, onDelete }: RoleCardProps) {
  const { t } = useTranslation();
  const isSystem = role.code === 'SUPER_ADMIN' || role.code === 'ADMIN';
  const isActive = role.status === 'active';
  const permCount = role.permissions?.length ?? 0;

  return (
    <Card
      hoverable
      className="role-card"
    >
      {/* 头部：图标 + 名称 + 状态 */}
      <div className="role-card__header" data-dark={isDark}>
        {/* 第一行：图标 + 角色名 + 状态标签 */}
        <div className="role-card__title-row">
          <div className="role-card__avatar" data-system={isSystem}>
            <TeamOutlined />
          </div>
          <div className="role-card__identity">
            <div className="role-card__name">
              {role.name}
            </div>
          </div>
          <Tag
            color={isActive ? 'success' : 'error'}
            className="m-0 shrink-0 rounded-xl font-medium"
          >
            {isActive ? t('system.user.statusNormal') : t('system.user.statusDisabled')}
          </Tag>
        </div>
        {/* 第二行：角色代码 + 系统角色标签 */}
        <div className="role-card__tags">
          <Tag>{role.code}</Tag>
          {isSystem && <Tag color="warning">{t('system.role.systemRole')}</Tag>}
        </div>
      </div>

      {/* 内容 */}
      <div className="role-card__content">
        {role.description && (
          <p className="role-card__description">
            {role.description}
          </p>
        )}
        <div className="role-card__permission">
          <KeyOutlined style={{ color: 'var(--color-primary)' }} />
          <span>{t('system.role.permissionCount')}</span>
          <strong>{permCount}</strong>
        </div>
      </div>

      {/* 操作按钮 */}
      <div className="role-card__actions">
        {canAssign && (
          <Button
              size="small"
              type="text"
              icon={<KeyOutlined />}
              onClick={() => onAssignMenu(role)}
          >
            {t('system.role.assignMenu')}
          </Button>
        )}
        {canUpdate && (
          <Button
            size="small"
            type="text"
            icon={<EditOutlined />}
            onClick={() => onEdit(role)}
          >
            {t('common.edit')}
          </Button>
        )}
        {canDelete && (
          <Popconfirm title={t('common.deleteConfirm')} onConfirm={() => onDelete(role.id)}>
            <Button size="small" type="text" danger icon={<DeleteOutlined />}>
              {t('common.delete')}
            </Button>
          </Popconfirm>
        )}
      </div>
    </Card>
  );
});

export default function SystemRole() {
  const { t } = useTranslation();
  const { theme } = useAppStore();
  const { hasPermission } = useAuthStore();
  const canCreate = hasPermission('system:role:create');
  const canUpdate = hasPermission('system:role:update');
  const canDelete = hasPermission('system:role:delete');
  const canAssign = hasPermission('system:role:assign');
  const canStatus = hasPermission('system:role:status');
  const isDark = theme === 'dark';
  const [viewMode, setViewMode] = useState<'card' | 'list'>('card');
  const [isModalVisible, setIsModalVisible] = useState(false);
  const [isDrawerVisible, setIsDrawerVisible] = useState(false);
  const [editingRole, setEditingRole] = useState<Role | null>(null);
  const [checkedMenuKeys, setCheckedMenuKeys] = useState<React.Key[]>([]);
  const [form] = Form.useForm();
  const [queryParams, setQueryParams] = useState({ page: 1, size: 10 });

  const { data: roleData, isLoading } = useRoles(queryParams);
  const { data: permissionData } = useAllPermissions();
  const { data: menuTreeData = [] } = useMenuTree();
  const createRoleMutation = useCreateRole();
  const updateRoleMutation = useUpdateRole();
  const deleteRoleMutation = useDeleteRole();
  const updateRoleStatusMutation = useUpdateRoleStatus();

  const roles = roleData?.records ?? [];
  const permissionByCode = useMemo(
    () => new Map((permissionData ?? []).map((permission) => [permission.code, permission])),
    [permissionData],
  );
  const allMenuNodes = useMemo(() => flattenMenuTree(menuTreeData), [menuTreeData]);

  const handleAdd = () => {
    setEditingRole(null);
    form.resetFields();
    setIsModalVisible(true);
  };

  const handleEdit = (record: Role) => {
    setEditingRole(record);
    form.setFieldsValue({
      name: record.name,
      code: record.code,
      description: record.description,
    });
    setIsModalVisible(true);
  };

  const handleDelete = (id: string) => {
    deleteRoleMutation.mutate(id, {
      onSuccess: () => {
        message.success(t('common.deleteSuccess'));
      },
    });
  };

  const handleAssignMenu = (record: Role) => {
    setEditingRole(record);
    const grantedCodes = new Set((record.permissions ?? []).map((permission) => permission.code));
    setCheckedMenuKeys(
      allMenuNodes
        .filter((node) => node.permissionCode && grantedCodes.has(node.permissionCode))
        .map((node) => node.id),
    );
    setIsDrawerVisible(true);
  };

  const handleOk = () => {
    form.validateFields().then((values) => {
      if (editingRole) {
        updateRoleMutation.mutate(
          { id: editingRole.id, data: values },
          {
            onSuccess: () => {
              message.success(t('common.editSuccess'));
              setIsModalVisible(false);
            },
          },
        );
      } else {
        createRoleMutation.mutate(values, {
          onSuccess: () => {
            message.success(t('common.createSuccess'));
            setIsModalVisible(false);
          },
        });
      }
    });
  };

  const handleSaveMenu = () => {
    if (!editingRole) return;
    if (permissionData === undefined) {
      message.error(t('system.role.permissionRegistryUnavailable'));
      return;
    }
    const selectedIds = new Set(checkedMenuKeys.map(String));
    const selectedCodes = allMenuNodes
      .filter((node) => selectedIds.has(node.id) && node.permissionCode)
      .map((node) => node.permissionCode as string);
    const permissionIds = [...new Set(selectedCodes)]
      .map((code) => permissionByCode.get(code)?.id)
      .filter((id): id is string => Boolean(id));
    updateRoleMutation.mutate(
      { id: editingRole.id, data: { permissionIds } },
      {
        onSuccess: () => {
          message.success(t('system.role.assignSuccess'));
          setIsDrawerVisible(false);
        },
      },
    );
  };

  /** 角色授权树直接复用菜单事实源，保存时按权限码映射到角色授权记录。 */
  const toTreeData = (nodes: Menu[]): TreeDataNode[] => {
    return nodes.map((node) => {
      const children = toTreeData(node.children ?? []);
      const typeLabel = node.menuType === 'button'
        ? t('system.menu.typeButton')
        : node.menuType === 'dir'
          ? t('system.menu.typeDirectory')
          : t('system.menu.typeMenu');
      return {
        key: node.id,
        title: (
          <span className="role-permission-tree__node">
            {node.menuType !== 'button' ? <FileTextOutlined aria-hidden="true" /> : <KeyOutlined aria-hidden="true" />}
            <span>{node.name}</span>
            <Tag color={node.menuType === 'button' ? 'green' : node.menuType === 'dir' ? 'purple' : 'blue'}>
              {typeLabel}
            </Tag>
            {node.permissionCode ? <code>{node.permissionCode}</code> : null}
          </span>
        ),
        children: children.length ? children : undefined,
      };
    });
  };

  const permissionPreview = useMemo(() => {
    const selectedIds = new Set(checkedMenuKeys.map(String));
    const selected = allMenuNodes.filter((node) => selectedIds.has(node.id));
    return {
      pages: selected.filter((node) => node.menuType === 'menu'),
      buttons: selected.filter((node) => node.menuType === 'button'),
    };
  }, [allMenuNodes, checkedMenuKeys]);

  /** 表格列定义 */
  const columns = [
    { title: t('system.role.roleName'), dataIndex: 'name', key: 'name' },
    { title: t('system.role.roleCode'), dataIndex: 'code', key: 'code', render: (code: string) => <Tag>{code}</Tag> },
    { title: t('common.description'), dataIndex: 'description', key: 'description' },
    {
      title: t('common.status'),
      dataIndex: 'status',
      key: 'status',
      render: (status: string, record: Role) => {
        const isSystem = record.code === 'SUPER_ADMIN' || record.code === 'ADMIN';
        return (
          <Switch
            size="small"
            checked={status === 'active'}
            disabled={isSystem || !canStatus}
            onChange={(checked) => {
              updateRoleStatusMutation.mutate(
                { id: record.id, status: checked ? 'active' : 'inactive' },
                { onSuccess: () => message.success(t('common.updateSuccess')) },
              );
            }}
          />
        );
      },
    },
    { title: t('common.actions'), key: 'action', render: (_: unknown, record: Role) => (
      <Space>
        {canAssign && (
          <Button type="link" size="small" onClick={() => handleAssignMenu(record)}>
            {t('system.role.assignMenu')}
          </Button>
        )}
        {canUpdate && (
          <Button type="link" size="small" icon={<EditOutlined />} onClick={() => handleEdit(record)}>
            {t('common.edit')}
          </Button>
        )}
        {canDelete && (
          <Popconfirm title={t('common.deleteConfirm')} onConfirm={() => handleDelete(record.id)}>
            <Button type="link" size="small" danger icon={<DeleteOutlined />}>
              {t('common.delete')}
            </Button>
          </Popconfirm>
        )}
      </Space>
    )}
  ];

  return (
    <PageContainer title={t('system.role.title')}>
      <Card variant="borderless" className="shadow-sm">
        {/* 顶部操作栏 */}
        <div className="role-toolbar">
          <span className="role-toolbar__count">
            {t('system.role.totalRolesPrefix')} <strong>{roles.length}</strong> {t('system.role.totalRolesSuffix')}
          </span>
          <Space>
            <Button
              size="small"
              type={viewMode === 'card' ? 'primary' : 'default'}
              icon={<AppstoreOutlined />}
              onClick={() => setViewMode('card')}
            />
            <Button
              size="small"
              type={viewMode === 'list' ? 'primary' : 'default'}
              icon={<UnorderedListOutlined />}
              onClick={() => setViewMode('list')}
            />
            <Button type="primary" icon={<PlusOutlined />} onClick={handleAdd} disabled={!canCreate}>
              {t('system.role.createRole')}
            </Button>
          </Space>
        </div>

        {/* 卡片视图 */}
        {viewMode === 'card' && (
          <>
            {isLoading ? (
              <Row gutter={[20, 20]}>
                {[1, 2, 3].map((i) => (
                  <Col key={i} xs={24} sm={12} lg={8}>
                    <Card className="rounded-xl">
                      <Skeleton active avatar paragraph={{ rows: 3 }} />
                    </Card>
                  </Col>
                ))}
              </Row>
            ) : roles.length === 0 ? (
              <Empty description={t('system.role.noData')} />
            ) : (
              <Row gutter={[20, 20]}>
                {roles.map((role) => (
                  <Col key={role.id} xs={24} sm={12} lg={8}>
                    <RoleCard
                      role={role}
                      isDark={isDark}
                      canAssign={canAssign}
                      canUpdate={canUpdate}
                      canDelete={canDelete}
                      onAssignMenu={handleAssignMenu}
                      onEdit={handleEdit}
                      onDelete={handleDelete}
                    />
                  </Col>
                ))}
              </Row>
            )}
          </>
        )}

        {/* 列表视图 */}
        {viewMode === 'list' && (
          <Table
            columns={columns}
            dataSource={roles}
            rowKey="id"
            loading={isLoading}
            pagination={{
              current: queryParams.page,
              pageSize: queryParams.size,
              total: roleData?.total ?? 0,
              onChange: (page, size) => setQueryParams({ page, size }),
              showSizeChanger: true,
              showTotal: (total) => t('common.total', { total }),
            }}
          />
        )}
      </Card>

      <Modal
        title={editingRole ? t('system.role.editRole') : t('system.role.createRole')}
        open={isModalVisible}
        onOk={handleOk}
        onCancel={() => setIsModalVisible(false)}
        confirmLoading={createRoleMutation.isPending || updateRoleMutation.isPending}
        destroyOnHidden
      >
        <Form form={form} layout="vertical">
          <Form.Item name="name" label={t('system.role.roleName')} rules={[{ required: true }]}>
            <Input />
          </Form.Item>
          <Form.Item name="code" label={t('system.role.roleCode')} rules={[{ required: true }]}>
            <Input disabled={!!editingRole} />
          </Form.Item>
          <Form.Item name="description" label={t('common.description')}>
            <Input.TextArea rows={3} />
          </Form.Item>
        </Form>
      </Modal>

      <Drawer
        title={t('system.role.assignMenuTitle', { name: editingRole?.name })}
        placement="right"
        onClose={() => setIsDrawerVisible(false)}
        open={isDrawerVisible}
        width={540}
        extra={
          <Button type="primary" onClick={handleSaveMenu} loading={updateRoleMutation.isPending}>
            {t('system.role.saveAssignment')}
          </Button>
        }
      >
        <div className="role-permission-layout">
          <Tree
            checkable
            checkStrictly={false}
            defaultExpandAll
            checkedKeys={checkedMenuKeys}
            onCheck={(keys) => setCheckedMenuKeys(keys as React.Key[])}
            treeData={toTreeData(menuTreeData)}
          />
          <section className="role-permission-preview" aria-label={t('system.role.finalPermissionPreview')}>
            <h3>{t('system.role.finalPermissionPreview')}</h3>
            <p>{t('system.role.finalPermissionPreviewHint')}</p>
            <div className="role-permission-preview__group">
              <strong>{t('system.role.visibleMenus', { count: permissionPreview.pages.length })}</strong>
              <Space wrap size={[6, 6]}>
                {permissionPreview.pages.map((permission) => (
                  <Tag key={permission.id}>{permission.name}</Tag>
                ))}
              </Space>
            </div>
            <div className="role-permission-preview__group">
              <strong>{t('system.role.allowedActions', { count: permissionPreview.buttons.length })}</strong>
              <Space wrap size={[6, 6]}>
                {permissionPreview.buttons.map((permission) => (
                  <Tag key={permission.id} color="blue">
                    {permission.name}
                  </Tag>
                ))}
              </Space>
            </div>
          </section>
        </div>
      </Drawer>
    </PageContainer>
  );
}
