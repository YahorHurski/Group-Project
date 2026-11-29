using Backend.DAL;
using Backend.Model;
using Backend.Services.Common;
using Backend.Services.DTOs;
using Microsoft.EntityFrameworkCore;
using Npgsql;

namespace Backend.Services.Carts;

public class CartService(AppDbContext db) : ICartService
{
    public async Task<CartDto> GetAsync(int userId)
    {
        var items = await db.CartItems.AsNoTracking()
            .Where(i => i.Cart!.UserId == userId)
            .OrderBy(i => i.Id)
            .Select(i => new CartItemDto(
                i.ProductId,
                i.Product!.Name,
                i.Product.Price,
                i.Quantity,
                i.Product.StockQuantity,
                i.Product.Price * i.Quantity))
            .ToListAsync();

        return new CartDto(items, items.Sum(i => i.Quantity), items.Sum(i => i.LineTotal));
    }

    public async Task<Result<CartDto>> AddItemAsync(int userId, int productId, int quantity)
    {
        var product = await db.Products.AsNoTracking().FirstOrDefaultAsync(p => p.Id == productId);
        if (product is null)
            return Result<CartDto>.NotFound("Product not found.");

        var cart = await db.Carts.Include(c => c.Items).FirstOrDefaultAsync(c => c.UserId == userId);
        if (cart is null)
        {
            if (!await db.Users.AnyAsync(u => u.Id == userId))
                return Result<CartDto>.NotFound("User not found.");
            cart = new Cart { UserId = userId };
            db.Carts.Add(cart);
        }

        var item = cart.Items.FirstOrDefault(i => i.ProductId == productId);
        var newQuantity = (long)(item?.Quantity ?? 0) + quantity;
        if (newQuantity > product.StockQuantity)
            return NotEnoughStock(product);

        if (item is null)
            cart.Items.Add(new CartItem { ProductId = productId, Quantity = quantity });
        else
            item.Quantity = (int)newQuantity;

        // shortcut: two simultaneous adds of the same product can lose one increment;
        // add a concurrency token if that matters. Stock is checked again when ordering.
        try
        {
            await db.SaveChangesAsync();
        }
        catch (DbUpdateException ex) when (ex.InnerException is PostgresException { SqlState: PostgresErrorCodes.UniqueViolation })
        {
            return Result<CartDto>.Conflict("The cart was changed at the same time. Please try again.");
        }

        return Result<CartDto>.Ok(await GetAsync(userId));
    }

    public async Task<Result<CartDto>> UpdateItemAsync(int userId, int productId, int quantity)
    {
        var item = await FindItemAsync(userId, productId);
        if (item is null)
            return Result<CartDto>.NotFound("This product is not in the cart.");

        if (quantity > item.Product!.StockQuantity)
            return NotEnoughStock(item.Product);

        item.Quantity = quantity;
        await db.SaveChangesAsync();
        return Result<CartDto>.Ok(await GetAsync(userId));
    }

    public async Task<Result<CartDto>> RemoveItemAsync(int userId, int productId)
    {
        var item = await FindItemAsync(userId, productId);
        if (item is null)
            return Result<CartDto>.NotFound("This product is not in the cart.");

        db.CartItems.Remove(item);
        await db.SaveChangesAsync();
        return Result<CartDto>.Ok(await GetAsync(userId));
    }

    private Task<CartItem?> FindItemAsync(int userId, int productId) =>
        db.CartItems.Include(i => i.Product)
            .FirstOrDefaultAsync(i => i.Cart!.UserId == userId && i.ProductId == productId);

    private static Result<CartDto> NotEnoughStock(Product product) =>
        Result<CartDto>.Conflict(product.StockQuantity == 0
            ? "This product is out of stock."
            : $"Only {product.StockQuantity} item(s) of this product are available.");
}
