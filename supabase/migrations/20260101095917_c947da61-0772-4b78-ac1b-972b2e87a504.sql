-- Create table for carousel ads
CREATE TABLE public.carousel_ads (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  image_url TEXT NOT NULL,
  title TEXT,
  link_url TEXT,
  display_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  created_by UUID REFERENCES auth.users(id)
);

-- Enable RLS
ALTER TABLE public.carousel_ads ENABLE ROW LEVEL SECURITY;

-- Everyone can view active ads
CREATE POLICY "Anyone can view active carousel ads"
ON public.carousel_ads
FOR SELECT
USING (is_active = true);

-- Admins can do everything
CREATE POLICY "Admins can manage carousel ads"
ON public.carousel_ads
FOR ALL
USING (public.has_role(auth.uid(), 'admin'));

-- Create trigger for updated_at
CREATE TRIGGER update_carousel_ads_updated_at
BEFORE UPDATE ON public.carousel_ads
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Create storage bucket for carousel images
INSERT INTO storage.buckets (id, name, public)
VALUES ('carousel-ads', 'carousel-ads', true);

-- Storage policies for carousel ads bucket
CREATE POLICY "Anyone can view carousel ad images"
ON storage.objects FOR SELECT
USING (bucket_id = 'carousel-ads');

CREATE POLICY "Admins can upload carousel ad images"
ON storage.objects FOR INSERT
WITH CHECK (bucket_id = 'carousel-ads' AND public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can update carousel ad images"
ON storage.objects FOR UPDATE
USING (bucket_id = 'carousel-ads' AND public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can delete carousel ad images"
ON storage.objects FOR DELETE
USING (bucket_id = 'carousel-ads' AND public.has_role(auth.uid(), 'admin'));