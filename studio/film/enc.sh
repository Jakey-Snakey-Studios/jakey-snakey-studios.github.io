# enc.sh <slug> <picture time> [trim start] [trim length]
S=$(cd "$(dirname "$0")" && pwd); H=$(cd "$S/../.." && pwd); g=$1; cd "$S"; mkdir -p clips shots
CM="scale=in_color_matrix=bt601:out_color_matrix=bt709"; TG="-colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv"
TR=""; [ -n "$3" ] && TR="-ss $3 -t $4"
nice -n 5 ffmpeg -v error -y $TR -i clips/$g-raw.mp4 -vf "$CM" -c:v libx264 -preset medium -crf 20 -maxrate 9M -bufsize 14M -profile:v high -level 4.2 -g 120 -pix_fmt yuv420p $TG -movflags +faststart -an $H/showcase/clips/$g.mp4
nice -n 5 ffmpeg -v error -y $TR -i clips/$g-raw.mp4 -vf "scale=1280:720:in_color_matrix=bt601:out_color_matrix=bt709" -c:v libx264 -preset medium -crf 23 -maxrate 3500k -bufsize 6M -profile:v high -level 4.0 -g 120 -pix_fmt yuv420p $TG -movflags +faststart -an $H/showcase/clips/$g-m.mp4
ffmpeg -v error -y -ss $2 -i clips/$g-raw.mp4 -frames:v 1 -vf "scale=in_color_matrix=bt601,format=rgb24" shots/scr-$g.png
python3 -c "
from PIL import Image;Image.open('shots/scr-$g.png').resize((1280,720),Image.LANCZOS).save('$H/arcade/tex/scr-$g.webp',quality=82,method=6)"
ffprobe -v error -show_entries stream=width,height,avg_frame_rate,nb_frames,bit_rate -of csv=p=0 $H/showcase/clips/$g.mp4; ls -la $H/showcase/clips/$g*.mp4 | awk '{print $5,$9}'
