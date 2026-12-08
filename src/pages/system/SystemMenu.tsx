import { useMemo, useState } from 'react';
import {
  Button,
  Form,
  Grid,
  Input,
  InputNumber,
  Modal,
  Select,
  Space,
  Switch,
  Tag,
  TreeSelect,
  Typography,
  message,
} from 'antd';
import type { TableColumnsType } from 'antd';
import {
  DeleteOutlined,
  EditOutlined,
  KeyOutlined,
  PlusOutlined,
} from '@ant-design/icons';
import { useTranslation } from 'react-i18next';
import PageContainer from '@/components/PageContainer/PageContainer';
import { ActionButtons, QueryState, ResponsiveTable } from '@/components/ui';
import {
  useCreateMenu,
  useDeleteMenu,
  useMenuTree,
  useRoles,
  useUpdateMenu,
} from '@/api/system';
import { PERMISSIONS, getPermissionDefinition } from '@/config/permissions';
import { useAuthStore } from '@/store/useAuthStore';
import type { Menu } from '@/types/system';
import { formatDateTime } from '@/utils/date';

interface ParentTreeNode {
  title: string;
  value: string;
  disabled?: boolean;
  children?: ParentTreeNode[];
}

const MENU_TYPE_CONFIG = {
  dir: { color: 'purple', labelKey: 'system.menu.typeDirectory' },
  menu: { color: 'blue', labelKey: 'system.menu.typeMenu' },
  button: { color: 'green', labelKey: 'system.menu.typeButton' },
};

const flattenMenus = (items: Menu[]): Menu[] =>
  items.flatMap((item) => [item, ...flattenMenus(item.children ?? [])]);

function toParentTreeData(tree: Menu[], buttonParentOnly = false): ParentTreeNode[] {
  return tree
    .filter((item) => buttonParentOnly ? item.menuType === 'menu' : item.menuType !== 'button')
    .map((item) => ({
      title: item.name,
      value: item.id,
      children: item.children?.length
        ? toParentTreeData(item.children, buttonParentOnly)
        : undefined,
    }));
}

export default function SystemMenu() {
  const { t } = useTranslation();
  const { hasPermission } = useAuthStore();
  const canCreate = hasPermission(PERMISSIONS.systemMenuCreate);
  const screens = Grid.useBreakpoint();

  const [isModalVisible, setIsModalVisible] = useState(false);
  const [editingMenu, setEditingMenu] = useState<Menu | null>(null);
  const [menuTypeValue, setMenuTypeValue] = useState<string>('menu');
  const [form] = Form.useForm();

  const menuQuery = useMenuTree();
  const roleQuery = useRoles({ page: 1, size: 200 });
  const createMenuMutation = useCreateMenu();
  const updateMenuMutation = useUpdateMenu();
  const deleteMenuMutation = useDeleteMenu();

  const menuTree = useMemo(() => menuQuery.data ?? [], [menuQuery.data]);
  const allMenus = useMemo(() => flattenMenus(menuTree), [menuTree]);
  const parentTreeData = useMemo(
    () => toParentTreeData(menuTree, menuTypeValue === 'button'),
    [menuTree, menuTypeValue],
  );
  const roleUsage = useMemo(() => {
    const usage = new Map<string, string[]>();
    (roleQuery.data?.records ?? []).forEach((role) => {
      (role.permissions ?? []).forEach((permission) => {
        if (!permission.code) return;
        const names = usage.get(permission.code) ?? [];
        names.push(role.name);
        usage.set(permission.code, names);
      });
    });
    return usage;
  }, [roleQuery.data?.records]);

  const openModal = (record: Menu | null, asButton = false, parent?: Menu) => {
    setEditingMenu(record);
    const nextType = record?.menuType ?? (asButton ? 'button' : 'menu');
    setMenuTypeValue(nextType);
    form.resetFields();
    form.setFieldsValue(record
      ? { ...record, visible: record.visible !== false }
      : {
          menuType: nextType,
          parentId: asButton ? parent?.id : undefined,
          sortOrder: 1,
          visible: !asButton,
        });
    setIsModalVisible(true);
  };

  const handleDelete = (id: string) => {
    deleteMenuMutation.mutate(id, {
      onSuccess: () => message.success(t('common.deleteSuccess')),
    });
  };

  const handleOk = async () => {
    const values = await form.validateFields();
    const payload = menuTypeValue === 'button'
      ? { ...values, path: undefined, component: undefined, icon: undefined, visible: false }
      : values;
    if (editingMenu) {
      updateMenuMutation.mutate(
        { id: editingMenu.id, data: payload },
        {
          onSuccess: () => {
            message.success(t('common.editSuccess'));
            setIsModalVisible(false);
          },
        },
      );
      return;
    }
    createMenuMutation.mutate(payload, {
      onSuccess: () => {
        message.success(t('common.createSuccess'));
        setIsModalVisible(false);
      },
    });
  };

  const validatePermissionCode = (_: unknown, value?: string) => {
    const code = value?.trim();
    if (menuTypeValue === 'button' && !code) {
      return Promise.reject(new Error(t('system.menu.permissionCodeRequired')));
    }
    if (!code) {
      return Promise.resolve();
    }
    const conflict = allMenus.find((item) =>
      item.permissionCode === code && item.id !== editingMenu?.id);
    if (conflict) {
      return Promise.reject(new Error(t('system.menu.permissionCodeConflict', { name: conflict.name })));
    }
    return Promise.resolve();
  };

  const isButtonType = menuTypeValue === 'button';
  const modalTitle = editingMenu
    ? (editingMenu.menuType === 'button'
        ? t('system.menu.editButtonPermission')
        : t('system.menu.editMenu'))
    : (isButtonType ? t('system.menu.createButtonPermission') : t('system.menu.createMenu'));

  const columns: TableColumnsType<Menu> = [
    {
      title: t('system.menu.menuName'),
      dataIndex: 'name',
      key: 'name',
      width: 220,
      render: (value: string, record) => (
        <Space size={6}>
          <Typography.Text strong>{value}</Typography.Text>
          {record.menuType === 'button' ? <KeyOutlined aria-hidden="true" /> : null}
        </Space>
      ),
    },
    {
      title: t('system.menu.menuType'),
      dataIndex: 'menuType',
      key: 'menuType',
      width: 90,
      render: (type: string) => {
        const config = MENU_TYPE_CONFIG[type as keyof typeof MENU_TYPE_CONFIG];
        return config ? <Tag color={config.color}>{t(config.labelKey)}</Tag> : <Tag>{type}</Tag>;
      },
    },
    {
      title: t('system.menu.routePath'),
      dataIndex: 'path',
      key: 'path',
      width: 190,
      responsive: ['md'],
      render: (value: string, record) => record.menuType === 'button' ? '—' : value || '—',
    },
    {
      title: t('system.menu.permissionCode'),
      dataIndex: 'permissionCode',
      key: 'permissionCode',
      width: 230,
      responsive: ['lg'],
      render: (value?: string) => value
        ? <Typography.Text code copyable>{value}</Typography.Text>
        : '—',
    },
    {
      title: t('system.menu.registryStatus'),
      key: 'registryStatus',
      width: 120,
      responsive: ['lg'],
      render: (_, record) => {
        if (!record.permissionCode) return <Tag>{t('system.menu.notApplicable')}</Tag>;
        const registered = getPermissionDefinition(record.permissionCode);
        return registered
          ? <Tag color="success">{t('system.menu.registered')}</Tag>
          : <Tag color="warning">{t('system.menu.customPermission')}</Tag>;
      },
    },
    {
      title: t('system.menu.roleUsage'),
      key: 'roleUsage',
      width: 130,
      responsive: ['xl'],
      render: (_, record) => {
        const roles = record.permissionCode ? roleUsage.get(record.permissionCode) ?? [] : [];
        return (
          <Typography.Text
            ellipsis={{ tooltip: roles.length ? roles.join('、') : t('system.menu.noRoleUsage') }}
          >
            {roles.length}
          </Typography.Text>
        );
      },
    },
    {
      title: t('system.menu.visible'),
      dataIndex: 'visible',
      key: 'visible',
      width: 80,
      responsive: ['md'],
      render: (visible: boolean, record) => record.menuType === 'button'
        ? '—'
        : <Tag color={visible !== false ? 'success' : 'default'}>
            {visible !== false ? t('system.menu.visibleYes') : t('system.menu.visibleNo')}
          </Tag>,
    },
    {
      title: t('common.actions'),
      key: 'action',
      width: screens.md ? 230 : 180,
      fixed: screens.md ? 'right' : undefined,
      render: (_, record) => (
        <ActionButtons
          items={[
            ...(record.menuType === 'menu' && canCreate ? [{
              key: 'add-button',
              label: t('system.menu.addButtonPermission'),
              icon: <KeyOutlined />,
              onClick: () => openModal(null, true, record),
              permission: PERMISSIONS.systemMenuCreate,
            }] : []),
            {
              key: 'edit',
              label: t('common.edit'),
              icon: <EditOutlined />,
              onClick: () => openModal(record),
              permission: PERMISSIONS.systemMenuUpdate,
            },
            {
              key: 'delete',
              label: t('common.delete'),
              icon: <DeleteOutlined />,
              danger: true,
              onClick: () => handleDelete(record.id),
              permission: PERMISSIONS.systemMenuDelete,
              confirmTitle: t('system.menu.deleteTitle', { name: record.name }),
              confirmDescription: t('system.menu.deleteImpact', {
                count: (roleUsage.get(record.permissionCode ?? '') ?? []).length,
              }),
            },
          ]}
          ariaLabel={t('common.actions')}
        />
      ),
    },
  ];

  return (
    <PageContainer title={t('system.menu.title')} description={t('system.menu.description')}>
      <div className="ui-toolbar">
        {canCreate ? (
          <Button type="primary" icon={<PlusOutlined />} onClick={() => openModal(null)}>
            {t('system.menu.createMenu')}
          </Button>
        ) : null}
      </div>

      <QueryState
        status={menuQuery.isLoading ? 'loading' : menuQuery.isError ? 'error' : allMenus.length ? 'ready' : 'empty'}
        title={t('system.menu.emptyTitle')}
        description={menuQuery.isError ? t('system.menu.loadFailed') : t('system.menu.emptyDescription')}
        error={menuQuery.error}
        onRetry={() => void menuQuery.refetch()}
        lastUpdated={menuQuery.dataUpdatedAt
          ? formatDateTime(new Date(menuQuery.dataUpdatedAt).toISOString())
          : undefined}
      >
        <ResponsiveTable<Menu>
          columns={columns}
          dataSource={menuTree}
          rowKey="id"
          defaultExpandAllRows
          pagination={false}
        />
      </QueryState>

      <Modal
        title={modalTitle}
        open={isModalVisible}
        onOk={() => void handleOk()}
        onCancel={() => setIsModalVisible(false)}
        confirmLoading={createMenuMutation.isPending || updateMenuMutation.isPending}
        destroyOnHidden
        width={560}
      >
        <Form form={form} layout="vertical">
          <Form.Item name="menuType" label={t('system.menu.menuType')} rules={[{ required: true }]}>
            <Select
              onChange={(value) => setMenuTypeValue(value)}
              options={[
                { value: 'dir', label: `${t('system.menu.typeDirectory')} · ${t('system.menu.moduleDirectory')}` },
                { value: 'menu', label: `${t('system.menu.typeMenu')} · ${t('system.menu.pageMenu')}` },
                { value: 'button', label: `${t('system.menu.typeButton')} · ${t('system.menu.buttonAction')}` },
              ]}
            />
          </Form.Item>

          <Form.Item
            name="parentId"
            label={isButtonType ? t('system.menu.ownerPage') : t('system.menu.parentMenu')}
            rules={[{ required: menuTypeValue !== 'dir' }]}
          >
            <TreeSelect
              treeData={parentTreeData}
              allowClear={menuTypeValue === 'dir'}
              disabled={isButtonType && !editingMenu}
              placeholder={t('system.menu.parentMenuPlaceholder')}
              showSearch
              treeNodeFilterProp="title"
              style={{ width: '100%' }}
            />
          </Form.Item>

          <Form.Item name="name" label={t('system.menu.menuName')} rules={[{ required: true }]}>
            <Input />
          </Form.Item>

          {!isButtonType ? (
            <>
              <Form.Item name="path" label={t('system.menu.routePath')} rules={[{ required: true }]}>
                <Input placeholder={t('system.menu.routePathExample')} />
              </Form.Item>
              <Form.Item name="component" label={t('system.menu.componentPath')}>
                <Input placeholder={t('system.menu.componentPathExample')} />
              </Form.Item>
              <Form.Item name="icon" label={t('system.menu.icon')}>
                <Input placeholder={t('system.menu.iconExample')} />
              </Form.Item>
            </>
          ) : null}

          <Form.Item
            name="permissionCode"
            label={t('system.menu.permissionCode')}
            rules={[
              { required: isButtonType, message: t('system.menu.permissionCodeRequired') },
              { validator: validatePermissionCode },
            ]}
          >
            <Input placeholder={t('system.menu.permissionCodeExample')} />
          </Form.Item>

          <Form.Item name="sortOrder" label={t('common.sortOrder')}>
            <InputNumber min={1} max={9999} style={{ width: '100%' }} />
          </Form.Item>

          {!isButtonType ? (
            <Form.Item name="visible" label={t('system.menu.visibleSwitch')} valuePropName="checked">
              <Switch
                checkedChildren={t('system.menu.show')}
                unCheckedChildren={t('system.menu.hide')}
              />
            </Form.Item>
          ) : null}
        </Form>
      </Modal>
    </PageContainer>
  );
}
