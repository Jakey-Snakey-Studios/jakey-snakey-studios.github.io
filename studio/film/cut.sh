# cut.sh <slug> <picture second in the raw film> <from-to> [from-to ...]   Joins the best parts of $OUT/<slug>-raw.mp4 into the TV clip, the phone clip and the shelf picture.
S=$(cd "$(dirname "$0")" && pwd); H=$(cd "$S/../.." && pwd); O=${OUT:-$S/clips}; g=$1; P=$2; shift 2; F=""; J=""; n=0
for r in "$@"; do F="$F[0:v]trim=${r%-*}:${r#*-},setpts=PTS-STARTPTS[p$n];"; J="$J[p$n]"; n=$((n+1)); done
TG="-colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv"; C="in_color_matrix=bt601:out_color_matrix=bt709"
nice -n 5 ffmpeg -v error -y -i "$O/$g-raw.mp4" -filter_complex "$F${J}concat=n=$n:v=1,split[x][y];[x]scale=$C[a];[y]scale=1280:720:$C[b]" \
  -map "[a]" -c:v libx264 -preset medium -crf 20 -maxrate 9M -bufsize 14M -profile:v high -level 4.2 -g 120 -pix_fmt yuv420p $TG -movflags +faststart -an "$H/showcase/clips/$g.mp4" \
  -map "[b]" -c:v libx264 -preset medium -crf 23 -maxrate 3500k -bufsize 6M -profile:v high -level 4.0 -g 120 -pix_fmt yuv420p $TG -movflags +faststart -an "$H/showcase/clips/$g-m.mp4"
ffmpeg -v error -y -ss "$P" -i "$O/$g-raw.mp4" -frames:v 1 -vf "scale=1280:720:flags=lanczos:in_color_matrix=bt601,format=rgb24" -c:v libwebp -quality 84 -compression_level 6 "$H/arcade/tex/scr-$g.webp"
for f in "$H/showcase/clips/$g.mp4" "$H/showcase/clips/$g-m.mp4"; do echo "$(basename "$f") $(ffprobe -v error -show_entries stream=width,height,avg_frame_rate,duration -of csv=p=0 "$f") $(($(stat -c %s "$f")/1024)) KB"; done; ls -la "$H/arcade/tex/scr-$g.webp" | awk '{print $5}'
