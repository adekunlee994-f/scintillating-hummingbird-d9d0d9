-- Seed the LMS catalogue from the academy's approved website course list.
-- Course fees and schedules remain sourced from src/data/academy.ts so they
-- are not duplicated or allowed to drift between the marketing site and LMS.

insert into public.courses (slug, title, category, description, learning_modes, is_published)
values
('web-development','Web Development','Technology','Learn to plan, build and publish responsive websites through guided practice and portfolio projects.',array['online','onsite'],true),
('3d-animation','3D Animation','Creative Technology','Develop practical 3D skills, from modelling and scene building to animation and final presentation.',array['online','onsite'],true),
('digital-marketing','Digital Marketing','Business & Growth','Learn to plan, create, distribute and measure marketing campaigns that help businesses reach and convert the right audience.',array['online','onsite'],true),
('cybersecurity','Cybersecurity','Technology','Build foundational knowledge of digital security, common threats and responsible ways to protect systems and information.',array['online','onsite'],true),
('video-editing','Video Editing','Creative Production','Turn raw footage into clear, engaging video stories for brands, creators and professional clients.',array['online','onsite'],true),
('ai-automation-content-creation','AI Automation & Content Creation','AI & Emerging Skills','Use generative AI tools and repeatable workflows to research, plan and produce useful content responsibly.',array['online','onsite'],true),
('artificial-intelligence-machine-learning','Artificial Intelligence & Machine Learning','AI & Emerging Skills','Explore core AI and machine-learning concepts through guided learning and applied exercises.',array['online','onsite'],true),
('generative-ai','Generative AI','AI & Emerging Skills','Understand and apply generative AI tools for text, visual and productivity workflows.',array['online','onsite'],true),
('graphic-design','Graphic Design','Creative Production','Develop visual communication skills through practical design exercises and portfolio projects.',array['online','onsite'],true),
('frontend-engineering','Frontend Engineering','Technology','Build modern web interfaces and strengthen frontend development skills through applied projects.',array['online','onsite'],true),
('data-analysis','Data Analysis','Technology & Business','Learn to prepare, analyse and communicate data to support informed decisions.',array['online','onsite'],true),
('virtual-assistant','Virtual Assistant','Business & Professional Skills','Build practical skills for remote administrative support, communication and digital operations.',array['online','onsite'],true),
('branding','Branding','Business & Creative','Learn the foundations of brand strategy, identity and consistent visual communication.',array['online','onsite'],true),
('project-management','Project Management','Business & Professional Skills','Learn to organise projects, coordinate work and communicate progress using practical methods.',array['online','onsite'],true)
on conflict (slug) do update set
  title = excluded.title,
  category = excluded.category,
  description = excluded.description,
  learning_modes = excluded.learning_modes,
  is_published = true,
  updated_at = now();


-- Keep the profile's preferred learning format from signup metadata.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, phone, learning_format)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    nullif(new.raw_user_meta_data ->> 'phone', ''),
    nullif(new.raw_user_meta_data ->> 'learning_format', '')
  )
  on conflict (id) do update set
    full_name = excluded.full_name,
    phone = excluded.phone,
    learning_format = excluded.learning_format,
    updated_at = now();

  insert into public.user_roles (user_id, role)
  values (new.id, 'student')
  on conflict (user_id) do nothing;

  return new;
end;
$$;
