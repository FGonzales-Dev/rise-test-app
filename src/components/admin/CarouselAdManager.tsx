import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Trash2, Plus, GripVertical, Upload, Image as ImageIcon, AlertCircle } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Alert, AlertDescription } from "@/components/ui/alert";

interface CarouselAd {
  id: string;
  image_url: string;
  title: string | null;
  link_url: string | null;
  display_order: number;
  is_active: boolean;
  created_at: string;
}

const RECOMMENDED_WIDTH = 600;
const RECOMMENDED_HEIGHT = 200;

export const CarouselAdManager = () => {
  const [ads, setAds] = useState<CarouselAd[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isUploading, setIsUploading] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [adToDelete, setAdToDelete] = useState<string | null>(null);

  // Form state for new ad
  const [newAdTitle, setNewAdTitle] = useState("");
  const [newAdLinkUrl, setNewAdLinkUrl] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  const fetchAds = async () => {
    const { data, error } = await supabase
      .from('carousel_ads')
      .select('*')
      .order('display_order', { ascending: true });

    if (error) {
      toast.error("Failed to load carousel ads");
      console.error(error);
    } else {
      setAds(data || []);
    }
    setIsLoading(false);
  };

  useEffect(() => {
    fetchAds();
  }, []);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (!file.type.startsWith('image/')) {
        toast.error("Please select an image file");
        return;
      }
      setSelectedFile(file);
      setPreviewUrl(URL.createObjectURL(file));
    }
  };

  const handleUploadAd = async () => {
    if (!selectedFile) {
      toast.error("Please select an image");
      return;
    }

    setIsUploading(true);

    try {
      // Upload image to storage
      const fileExt = selectedFile.name.split('.').pop();
      const fileName = `${Date.now()}.${fileExt}`;
      const filePath = `ads/${fileName}`;

      const { error: uploadError } = await supabase.storage
        .from('carousel-ads')
        .upload(filePath, selectedFile);

      if (uploadError) throw uploadError;

      // Get public URL
      const { data: { publicUrl } } = supabase.storage
        .from('carousel-ads')
        .getPublicUrl(filePath);

      // Get current user
      const { data: { user } } = await supabase.auth.getUser();

      // Calculate next display order
      const maxOrder = ads.length > 0 ? Math.max(...ads.map(a => a.display_order)) : -1;

      // Insert into database
      const { error: insertError } = await supabase
        .from('carousel_ads')
        .insert({
          image_url: publicUrl,
          title: newAdTitle || null,
          link_url: newAdLinkUrl || null,
          display_order: maxOrder + 1,
          is_active: true,
          created_by: user?.id
        });

      if (insertError) throw insertError;

      toast.success("Ad uploaded successfully");
      
      // Reset form
      setNewAdTitle("");
      setNewAdLinkUrl("");
      setSelectedFile(null);
      setPreviewUrl(null);
      
      // Refresh ads list
      fetchAds();
    } catch (error: any) {
      toast.error(error.message || "Failed to upload ad");
      console.error(error);
    } finally {
      setIsUploading(false);
    }
  };

  const handleToggleActive = async (id: string, currentState: boolean) => {
    const { error } = await supabase
      .from('carousel_ads')
      .update({ is_active: !currentState })
      .eq('id', id);

    if (error) {
      toast.error("Failed to update ad status");
    } else {
      setAds(ads.map(ad => 
        ad.id === id ? { ...ad, is_active: !currentState } : ad
      ));
      toast.success(`Ad ${!currentState ? 'activated' : 'deactivated'}`);
    }
  };

  const confirmDelete = (id: string) => {
    setAdToDelete(id);
    setDeleteDialogOpen(true);
  };

  const handleDeleteAd = async () => {
    if (!adToDelete) return;

    const ad = ads.find(a => a.id === adToDelete);
    if (!ad) return;

    try {
      // Extract file path from URL
      const urlParts = ad.image_url.split('/carousel-ads/');
      if (urlParts.length > 1) {
        const filePath = urlParts[1];
        await supabase.storage.from('carousel-ads').remove([filePath]);
      }

      // Delete from database
      const { error } = await supabase
        .from('carousel_ads')
        .delete()
        .eq('id', adToDelete);

      if (error) throw error;

      setAds(ads.filter(a => a.id !== adToDelete));
      toast.success("Ad deleted successfully");
    } catch (error: any) {
      toast.error(error.message || "Failed to delete ad");
    } finally {
      setDeleteDialogOpen(false);
      setAdToDelete(null);
    }
  };

  const handleMoveUp = async (index: number) => {
    if (index === 0) return;
    
    const newAds = [...ads];
    const temp = newAds[index].display_order;
    newAds[index].display_order = newAds[index - 1].display_order;
    newAds[index - 1].display_order = temp;

    // Swap positions in array
    [newAds[index], newAds[index - 1]] = [newAds[index - 1], newAds[index]];
    setAds(newAds);

    // Update in database
    await Promise.all([
      supabase.from('carousel_ads').update({ display_order: newAds[index].display_order }).eq('id', newAds[index].id),
      supabase.from('carousel_ads').update({ display_order: newAds[index - 1].display_order }).eq('id', newAds[index - 1].id)
    ]);
  };

  const handleMoveDown = async (index: number) => {
    if (index === ads.length - 1) return;
    
    const newAds = [...ads];
    const temp = newAds[index].display_order;
    newAds[index].display_order = newAds[index + 1].display_order;
    newAds[index + 1].display_order = temp;

    // Swap positions in array
    [newAds[index], newAds[index + 1]] = [newAds[index + 1], newAds[index]];
    setAds(newAds);

    // Update in database
    await Promise.all([
      supabase.from('carousel_ads').update({ display_order: newAds[index].display_order }).eq('id', newAds[index].id),
      supabase.from('carousel_ads').update({ display_order: newAds[index + 1].display_order }).eq('id', newAds[index + 1].id)
    ]);
  };

  return (
    <div className="space-y-6">
      {/* Upload New Ad */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Plus className="w-5 h-5" />
            Add New Ad
          </CardTitle>
          <CardDescription>
            Upload a new image for the homepage carousel
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Alert>
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>
              <strong>Recommended image size:</strong> {RECOMMENDED_WIDTH} × {RECOMMENDED_HEIGHT} pixels (3:1 aspect ratio)
            </AlertDescription>
          </Alert>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-4">
              <div>
                <Label htmlFor="ad-image">Image</Label>
                <div className="mt-1">
                  <label className="flex flex-col items-center justify-center w-full h-32 border-2 border-dashed rounded-lg cursor-pointer bg-muted/50 hover:bg-muted transition-colors">
                    <div className="flex flex-col items-center justify-center pt-5 pb-6">
                      <Upload className="w-8 h-8 mb-2 text-muted-foreground" />
                      <p className="text-sm text-muted-foreground">
                        {selectedFile ? selectedFile.name : "Click to upload image"}
                      </p>
                    </div>
                    <input
                      id="ad-image"
                      type="file"
                      className="hidden"
                      accept="image/*"
                      onChange={handleFileSelect}
                    />
                  </label>
                </div>
              </div>

              <div>
                <Label htmlFor="ad-title">Title (optional)</Label>
                <Input
                  id="ad-title"
                  placeholder="Ad title for reference"
                  value={newAdTitle}
                  onChange={(e) => setNewAdTitle(e.target.value)}
                />
              </div>

              <div>
                <Label htmlFor="ad-link">Link URL (optional)</Label>
                <Input
                  id="ad-link"
                  placeholder="https://example.com"
                  value={newAdLinkUrl}
                  onChange={(e) => setNewAdLinkUrl(e.target.value)}
                />
              </div>

              <Button 
                onClick={handleUploadAd} 
                disabled={!selectedFile || isUploading}
                className="w-full"
              >
                {isUploading ? "Uploading..." : "Upload Ad"}
              </Button>
            </div>

            {/* Preview */}
            <div>
              <Label>Preview</Label>
              <div className="mt-1 aspect-[3/1] bg-muted rounded-lg overflow-hidden flex items-center justify-center">
                {previewUrl ? (
                  <img src={previewUrl} alt="Preview" className="w-full h-full object-cover" />
                ) : (
                  <div className="text-muted-foreground flex flex-col items-center gap-2">
                    <ImageIcon className="w-10 h-10" />
                    <span className="text-sm">No image selected</span>
                  </div>
                )}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Existing Ads */}
      <Card>
        <CardHeader>
          <CardTitle>Carousel Ads</CardTitle>
          <CardDescription>
            Manage your homepage carousel advertisements. Drag to reorder.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="text-center py-8 text-muted-foreground">Loading...</div>
          ) : ads.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              No carousel ads yet. Upload one above.
            </div>
          ) : (
            <div className="space-y-3">
              {ads.map((ad, index) => (
                <div
                  key={ad.id}
                  className="flex items-center gap-4 p-3 border rounded-lg bg-card"
                >
                  <div className="flex flex-col gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-6 w-6"
                      onClick={() => handleMoveUp(index)}
                      disabled={index === 0}
                    >
                      <GripVertical className="w-4 h-4 rotate-90" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-6 w-6"
                      onClick={() => handleMoveDown(index)}
                      disabled={index === ads.length - 1}
                    >
                      <GripVertical className="w-4 h-4 rotate-90" />
                    </Button>
                  </div>

                  <div className="w-24 h-8 bg-muted rounded overflow-hidden flex-shrink-0">
                    <img 
                      src={ad.image_url} 
                      alt={ad.title || 'Ad'} 
                      className="w-full h-full object-cover"
                    />
                  </div>

                  <div className="flex-1 min-w-0">
                    <p className="font-medium truncate">
                      {ad.title || "Untitled Ad"}
                    </p>
                    {ad.link_url && (
                      <p className="text-xs text-muted-foreground truncate">
                        {ad.link_url}
                      </p>
                    )}
                  </div>

                  <Badge variant={ad.is_active ? "default" : "secondary"}>
                    {ad.is_active ? "Active" : "Inactive"}
                  </Badge>

                  <div className="flex items-center gap-2">
                    <Switch
                      checked={ad.is_active}
                      onCheckedChange={() => handleToggleActive(ad.id, ad.is_active)}
                    />
                    <Button
                      variant="ghost"
                      size="icon"
                      className="text-destructive hover:text-destructive"
                      onClick={() => confirmDelete(ad.id)}
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Ad</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete this ad? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteAd} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};
