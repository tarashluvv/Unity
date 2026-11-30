'use client';

import { useState, useEffect } from 'react';
import { useNavigation } from '@/contexts/NavigationContext';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table } from '@/components/ui/table';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { ArrowLeft, Plus, Trash2, Shield } from 'lucide-react';
import { toast } from 'sonner';

interface Permission {
  id: number;
  category_id: number;
  category_name: string;
  category_type: string;
  user_id: number;
  user_name: string;
  telegram_id: number;
  can_view: boolean;
  can_edit: boolean;
  can_delete: boolean;
  granted_by_name?: string;
  granted_at: string;
}

interface Category {
  id: number;
  name: string;
  type: string;
}

interface User {
  id: number;
  name: string;
  telegram_id: number;
  role: string;
}

export default function CategoryAccessPage() {
  const { navigate } = useNavigation();
  const [permissions, setPermissions] = useState<Permission[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [hrManagers, setHRManagers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [showGrantModal, setShowGrantModal] = useState(false);

  const [formData, setFormData] = useState({
    category_id: '',
    user_id: '',
    can_view: true,
    can_edit: false,
    can_delete: false,
  });

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      setLoading(true);

      const [permissionsRes, categoriesRes, usersRes] = await Promise.all([
        fetch('/api/category-access'),
        fetch('/api/categories'),
        fetch('/api/users?role=hr_manager'),
      ]);

      if (permissionsRes.ok) {
        const data = await permissionsRes.json();
        setPermissions(data.permissions || []);
      }

      if (categoriesRes.ok) {
        const data = await categoriesRes.json();
        setCategories(data.categories || []);
      }

      if (usersRes.ok) {
        const data = await usersRes.json();
        setHRManagers(data.users || []);
      }
    } catch (error) {
      console.error('Error loading data:', error);
      toast.error('Failed to load category access');
    } finally {
      setLoading(false);
    }
  };

  const handleGrant = async () => {
    if (!formData.category_id || !formData.user_id) {
      toast.error('Please select both category and user');
      return;
    }

    try {
      const res = await fetch('/api/category-access', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          category_id: parseInt(formData.category_id),
          user_id: parseInt(formData.user_id),
          can_view: formData.can_view,
          can_edit: formData.can_edit,
          can_delete: formData.can_delete,
        }),
      });

      if (res.ok) {
        toast.success('Category access granted');
        setShowGrantModal(false);
        setFormData({
          category_id: '',
          user_id: '',
          can_view: true,
          can_edit: false,
          can_delete: false,
        });
        loadData();
      } else {
        const error = await res.json();
        toast.error(error.error || 'Failed to grant access');
      }
    } catch (error) {
      console.error('Error granting access:', error);
      toast.error('Failed to grant access');
    }
  };

  const handleRevoke = async (categoryId: number, userId: number) => {
    if (!confirm('Are you sure you want to revoke this access?')) {
      return;
    }

    try {
      const res = await fetch(`/api/category-access?category_id=${categoryId}&user_id=${userId}`, {
        method: 'DELETE',
      });

      if (res.ok) {
        toast.success('Access revoked');
        loadData();
      } else {
        const error = await res.json();
        toast.error(error.error || 'Failed to revoke access');
      }
    } catch (error) {
      console.error('Error revoking access:', error);
      toast.error('Failed to revoke access');
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 p-6">
      <div className="max-w-7xl mx-auto">
        <div className="mb-6">
          <Button variant="outline" onClick={() => navigate({ page: 'home' })}>
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back to Home
          </Button>
        </div>

        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <Shield className="w-8 h-8 text-blue-600" />
                <CardTitle className="text-2xl">Category Access Control</CardTitle>
              </div>
              <Button onClick={() => setShowGrantModal(true)}>
                <Plus className="w-4 h-4 mr-2" />
                Grant Access
              </Button>
            </div>
          </CardHeader>

          <CardContent>
            {loading ? (
              <div className="text-center py-8">Loading...</div>
            ) : permissions.length === 0 ? (
              <div className="text-center py-8 text-gray-500">
                No category access permissions configured yet
              </div>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <thead>
                    <tr>
                      <th>Category</th>
                      <th>Type</th>
                      <th>User</th>
                      <th>View</th>
                      <th>Edit</th>
                      <th>Delete</th>
                      <th>Granted By</th>
                      <th>Granted At</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {permissions.map((permission) => (
                      <tr key={permission.id}>
                        <td className="font-medium">{permission.category_name}</td>
                        <td>{permission.category_type}</td>
                        <td>
                          {permission.user_name}
                          <div className="text-xs text-gray-500">ID: {permission.telegram_id}</div>
                        </td>
                        <td>
                          <Checkbox checked={permission.can_view} disabled />
                        </td>
                        <td>
                          <Checkbox checked={permission.can_edit} disabled />
                        </td>
                        <td>
                          <Checkbox checked={permission.can_delete} disabled />
                        </td>
                        <td>{permission.granted_by_name || '-'}</td>
                        <td className="text-sm" suppressHydrationWarning>
                          {permission.granted_at}
                        </td>
                        <td>
                          <Button
                            size="sm"
                            variant="destructive"
                            onClick={() => handleRevoke(permission.category_id, permission.user_id)}
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {showGrantModal && (
        <Dialog open onOpenChange={() => setShowGrantModal(false)}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Grant Category Access</DialogTitle>
            </DialogHeader>

            <div className="space-y-4">
              <div>
                <Label htmlFor="category_id">Category</Label>
                <Select
                  value={formData.category_id}
                  onValueChange={(value) => setFormData({ ...formData, category_id: value })}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Select Category" />
                  </SelectTrigger>
                  <SelectContent>
                    {categories.map((category) => (
                      <SelectItem key={category.id} value={category.id.toString()}>
                        {category.name} ({category.type})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label htmlFor="user_id">HR Manager</Label>
                <Select
                  value={formData.user_id}
                  onValueChange={(value) => setFormData({ ...formData, user_id: value })}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Select HR Manager" />
                  </SelectTrigger>
                  <SelectContent>
                    {hrManagers.map((user) => (
                      <SelectItem key={user.id} value={user.id.toString()}>
                        {user.name} (ID: {user.telegram_id})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>Permissions</Label>
                <div className="space-y-2">
                  <label className="flex items-center gap-2">
                    <Checkbox
                      checked={formData.can_view}
                      onCheckedChange={(checked) =>
                        setFormData({ ...formData, can_view: checked as boolean })
                      }
                    />
                    <span>Can View</span>
                  </label>
                  <label className="flex items-center gap-2">
                    <Checkbox
                      checked={formData.can_edit}
                      onCheckedChange={(checked) =>
                        setFormData({ ...formData, can_edit: checked as boolean })
                      }
                    />
                    <span>Can Edit</span>
                  </label>
                  <label className="flex items-center gap-2">
                    <Checkbox
                      checked={formData.can_delete}
                      onCheckedChange={(checked) =>
                        setFormData({ ...formData, can_delete: checked as boolean })
                      }
                    />
                    <span>Can Delete</span>
                  </label>
                </div>
              </div>

              <div className="flex gap-3 justify-end">
                <Button variant="outline" onClick={() => setShowGrantModal(false)}>
                  Cancel
                </Button>
                <Button onClick={handleGrant}>Grant Access</Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
