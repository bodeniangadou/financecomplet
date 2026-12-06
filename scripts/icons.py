from PIL import Image, ImageDraw
def icon(size, scale=1.0, radius=0.22):
    s = 1024
    img = Image.new('RGBA', (s, s), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    d.rounded_rectangle([0, 0, s-1, s-1], radius=int(s*radius), fill=(4, 120, 87, 255))
    c = lambda x, y: (s/2 + (x-512)*scale, s/2 + (y-512)*scale)
    for x, top in [(262, 590), (442, 480), (622, 360)]:
        d.rounded_rectangle([*c(x, top), *c(x+140, 770)], radius=int(32*scale), fill=(255, 255, 255, 255))
    d.line([c(270, 450), c(450, 330), c(560, 370), c(750, 235)], fill=(167, 243, 208, 255), width=int(46*scale), joint='curve')
    return img.resize((size, size), Image.LANCZOS)
for n in (192, 512): icon(n).save(f'public/icons/icon-{n}.png')
icon(512, 0.72, 0).save('public/icons/maskable-512.png')
icon(180, 0.9, 0).save('public/icons/apple-touch-icon.png')
icon(64).save('public/icons/favicon.png')
