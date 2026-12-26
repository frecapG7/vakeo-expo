import { v3Path } from "@/lib/api-v3";
import { canonicalizeAffiliateUrl } from "@/lib/awin";
import axios from "@/lib/axios";
import { useMutation } from "@tanstack/react-query";








const postLinkPreview = async (url: string): Promise<any> => {
    // Jamais de lien tracké au scraper : on prévisualise l'URL canonique
    // (sinon preview cassée derrière la redirection + awinaffid diffusé au back).
    const response = await axios.post(v3Path("/link-preview"), {
        url: canonicalizeAffiliateUrl(url)
    });
    return response.data;

}

export const usePostLinkPreview = () => {
    return useMutation<any, Error, any>({
        mutationFn: (url) => postLinkPreview(url)
    });
}